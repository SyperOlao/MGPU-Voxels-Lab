// Freestanding adapter for the two functions extracted from VoxelMesher.cpp.
// The browser supplies one isolated chunk. Neighbours outside it are air.
using DWORD = unsigned;
static unsigned char cells[32 * 16 * 32];
static int targetAxis, targetSlice;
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
    };
    struct ChunkNeighbors {
        VoxelChunk center;
        BlockType GetBlock(int x, int y, int z) const {
            if (unsigned(x) >= 16 || unsigned(y) >= 16 || unsigned(z) >= 16) return BlockType::Air;
            return BlockType(cells[(x * 16 + y) * 32 + z]);
        }
    };
}

struct Vector3 {
    float x,y,z;
    Vector3 operator*(Vector3 b) const { return {x*b.x,y*b.y,z*b.z}; }
    Vector3 operator+(Vector3 b) const { return {x+b.x,y+b.y,z+b.z}; }
};
struct Vertex {
    Vector3 Position;
    struct {float x,y;} TexCord;
    Vector3 TangentU;
};
static_assert(sizeof(Vertex) == 8 * sizeof(float));

// Keep only the last four vertices in Wasm. The host copies them on AppendQuad.
struct GeometryGenerator {
    struct MeshData {
        struct {
            int count = 0;
            Vertex last[4];
            int size() const { return count; }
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
                return {{(p>>2)-.5f,((p>>1)&1)-.5f,(p&1)-.5f}, {float(t>>1),float(t&1)}, {}};
            }
        } Vertices;
        struct {
            DWORD last[6];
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

namespace portable {
    int abs(int n) { return n<0 ? -n : n; }
    template<class Predicate>
    bool all_of(const int* p, const int* end, Predicate matches) {
        while (p != end) if (!matches(*p++)) return false;
        return true;
    }
    void fill_n(int* p, int count, int value) { while (count--) *p++=value; }
}
#define assert(test) do { if (!(test)) __builtin_trap(); } while (false)

extern "C" void frame(int line, const int* mask, int u, int v, int width, int height, int key, int count);
extern "C" void quad(int axis, int slice, int u, int v, int width, int height, int key, const Vertex*, const DWORD*);

#include "quad.inc"
namespace Voxels {
    struct VoxelMesher {
        static GeometryGenerator::MeshData BuildGreedyMeshing(const ChunkNeighbors&);
    };
    #include "greedy.inc"
}

extern "C" int run(int axis, int slice) {
    targetAxis = axis;
    targetSlice = slice;
    return Voxels::VoxelMesher::BuildGreedyMeshing({}).Vertices.size()/4;
}
