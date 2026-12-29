// Freestanding adapter for the meshing functions extracted from VoxelMesher.cpp.
// The browser supplies one isolated chunk. Neighbours outside it are air.
using DWORD = unsigned;
static unsigned char cells[32 * 16 * 32];
static int targetAxis, targetSlice, selectedQuad;
extern "C" unsigned char* input() { return cells; }

namespace Voxels {
    enum class BlockType : unsigned char { Air, Grass, Dirt, Stone };
    int TextureLayer(BlockType type) { return static_cast<int>(type) - 1; }
    struct VoxelChunk {
        static constexpr int Size = 16;
        bool Empty() const {
            for (auto block : cells) if (block) return false;
            return true;
        }
        BlockType GetBlock(int x, int y, int z) const {
            if (unsigned(x) >= 16 || unsigned(y) >= 16 || unsigned(z) >= 16) return BlockType::Air;
            return BlockType(cells[(x * 16 + y) * 32 + z]);
        }
        bool IsSolid(int x,int y,int z) const { return GetBlock(x,y,z)!=BlockType::Air; }
        bool Uniform() const {
            for(int x=0;x<16;++x) for(int y=0;y<16;++y) for(int z=0;z<16;++z)
                if(GetBlock(x,y,z)!=GetBlock(0,0,0)) return false;
            return true;
        }
    };
    struct ChunkNeighbors {
        VoxelChunk center;
        const VoxelChunk *minusX=nullptr,*plusX=nullptr,*minusY=nullptr,*plusY=nullptr,*minusZ=nullptr,*plusZ=nullptr;
        BlockType GetBlock(int x,int y,int z) const { return center.GetBlock(x,y,z); }
        bool IsSolid(int x,int y,int z) const { return center.IsSolid(x,y,z); }
    };
}

struct Vector3 {
    float x,y,z;
    Vector3 operator*(Vector3 b) const { return {x*b.x,y*b.y,z*b.z}; }
    Vector3 operator+(Vector3 b) const { return {x+b.x,y+b.y,z+b.z}; }
    Vector3& operator+=(Vector3 b) { return *this=*this+b; }
};
struct Vertex {
    Vector3 Position;
    struct {float x,y;} TexCord;
    Vector3 TangentU, Normal;
};
static_assert(sizeof(Vertex) == 11 * sizeof(float));

// Keep only the last four vertices in Wasm. The host copies them on AppendQuad.
struct GeometryGenerator {
    struct MeshData {
        struct {
            int count = 0;
            Vertex last[4];
            int size() const { return count; }
            void reserve(int) {}
            void push_back(Vertex v) { last[count++ % 4] = v; }
            Vertex operator[](int i) const {
                // Unit box in Common/GeometryGenerator.cpp order, encoded as XYZ and UV bits.
                constexpr unsigned char xyz[] = {
                    0,2,6,4, 1,5,7,3, 2,3,7,6, 0,4,5,1, 1,3,2,0, 4,6,7,5
                };
                constexpr unsigned char uv[] = {
                    1,0,2,3, 3,1,0,2, 0,1,3,2, 3,1,0,2, 1,0,2,3, 1,0,2,3
                };
                const int p = xyz[i], t = uv[i];
                constexpr Vector3 normals[]={{0,0,-1},{0,0,1},{0,1,0},{0,-1,0},{-1,0,0},{1,0,0}};
                return {{(p>>2)-.5f,((p>>1)&1)-.5f,(p&1)-.5f}, {float(t>>1),float(t&1)}, {}, normals[i/4]};
            }
        } Vertices;
        struct {
            DWORD last[6];
            void reserve(int) {}
            int end() const { return 0; }
            void insert(int, const DWORD (&data)[6]) {
                for (int i=0; i<6; ++i) last[i]=data[i];
            }
        } Indices32;
    };
    MeshData CreateBox(float, float, float, unsigned) {
        MeshData box;
        box.Vertices.count = 24;
        return box;
    }
};

extern "C" void* memset(void* dst,int c,unsigned n) {
    auto* out=static_cast<volatile unsigned char*>(dst);
    for(unsigned i=0;i<n;++i) out[i]=c;
    return dst;
}
namespace std {
    template<class T> struct initializer_list {
        const T* first;
        decltype(sizeof(0)) count;
        const T* begin() const { return first; }
        const T* end() const { return first+count; }
    };
}
namespace portable {
    using uint16_t=unsigned short;
    // At most eight alternating solid/air runs per axis on a line of 16 cells.
    template<class T> struct vector {
        static constexpr int capacity=3*16*16*8*2;
        inline static T data[capacity];
        int count=0;
        int size() const { return count; }
        void push_back(T item) {
            if(count==capacity) __builtin_trap();
            data[count++]=item;
        }
        const T* begin() const { return data; }
        const T* end() const { return data+count; }
    };
    int abs(int n) { return n<0 ? -n : n; }
    template<class Predicate>
    bool all_of(const int* p, const int* end, Predicate matches) {
        while (p != end) if (!matches(*p++)) return false;
        return true;
    }
    template<class T> void fill_n(T* p, int count, T value) { while (count--) *p++=value; }
}
static void _BitScanForward(unsigned long* offset,unsigned word) {
    if(!word) __builtin_trap();
    *offset=__builtin_ctz(word);
}
#define assert(test) do { if (!(test)) __builtin_trap(); } while (false)

extern "C" void frame(int line, const int* mask, int u, int v, int width, int height, int key, int count);
extern "C" void quad(int axis, int slice, int u, int v, int width, int height, int key, const Vertex*, const DWORD*);
extern "C" void block(int x,int y,int z,int count);
extern "C" void bits(int line,const unsigned short* rows);

#include "quad.inc"
#include "rows.inc"
static void reportFace(int x,int y,int z,int face,int type,const GeometryGenerator::MeshData& result) {
    const int p[]={x,y,z};
    for(const auto& plane:FacePlanes) {
        const bool positive=face==plane.PositiveFace;
        if(positive || face==plane.NegativeFace)
            quad(plane.NormalAxis,p[plane.NormalAxis]+positive,p[plane.UAxis],p[plane.VAxis],1,1,
                 positive?type:-type,result.Vertices.last,result.Indices32.last);
    }
}
namespace Voxels {
    struct VoxelMesher {
        static GeometryGenerator::MeshData BuildGreedyMeshing(const ChunkNeighbors&);
        static GeometryGenerator::MeshData BuildCulling(const ChunkNeighbors&);
        static GeometryGenerator::MeshData BuildBinaryGreedy(const ChunkNeighbors&,bool);
    };
    #include "greedy.inc"
    #include "culling.inc"
    #include "binary.inc"
}

extern "C" int culling() { return Voxels::VoxelMesher::BuildCulling({}).Vertices.size()/4; }
extern "C" int binary(int index) {
    selectedQuad=index;
    return Voxels::VoxelMesher::BuildBinaryGreedy({},false).Vertices.size()/4;
}

extern "C" int run(int axis, int slice) {
    targetAxis = axis;
    targetSlice = slice;
    return Voxels::VoxelMesher::BuildGreedyMeshing({}).Vertices.size()/4;
}
