// Build one instrumented module per lesson. The input window spans 4 × 9 × 1
// chunks, including the complete vertical extent [-64,79] of the sample worlds.
#include <optional>
#include <span>
#include "Voxels/ChunkCoord.h"
#include "Voxels/WorldSettings.cpp"

namespace Voxels {
    struct ChunkView {
        VoxelChunk::Cells cells;
        BlockType GetBlock(int x,int y,int z) const { return cells[(x*16+y)*16+z]; }
    };
    struct Resident { ChunkView blocks; bool loading; };
    struct VoxelWorld {
        ChunkCoord first;
        Resident chunks[4*9];
        Cell MinCell() const { return FirstCell(first); }
        Cell EndCell() const { return FirstCell({first.x+4,5,first.z+1}); }
        const VoxelWorld& Chunks() const { return *this; }
        const Resident& at(ChunkCoord c) const {
            return chunks[(c.x-first.x)*9+(c.y-first.y)];
        }
    };
}
#include "Voxels/SurfaceTile.h"
#include "stage-observe.h"
#include "Voxels/VoxelTerrain.cpp"
#include "Voxels/TerrainFeatures.cpp"

using namespace Voxels;
static VoxelWorld world;
static WorldSettings settings;
static BlockType section[144][64];

#if STAGE == 6
// Revisit a column using the original Rock and Mask implementations,
// including the four halo samples per chunk.
extern "C" const void* probe(int x,int z) {
    const auto column=VoxelTerrain::Column(x,z,settings);
    Volume volume(x,z,settings,column);
    for(auto& row:study::rows)
        row={column.baseY,column.cover,column.displacement,study::none,study::none,study::none,study::none};
    study::enabled=true;
    for(int y=-64;y<80;y+=16) {
        const auto mask=volume.Mask<16>(y);
        for(int i=0;i<16;++i)study::rows[y+64+i][9]=int(mask);
    }
    study::enabled=false;
    return study::rows;
}
#endif

extern "C" unsigned layer(BlockType id,int normalY) {
    return TextureLayer(id,normalY);
}

extern "C" bool visible(BlockType owner,BlockType neighbor) {
    return VisibleFace(owner,neighbor);
}

static int sectionZ;
extern "C" const void* generate(unsigned seed, unsigned version, int firstX, int z,
                                int sea, int depth, int width, int entrances, int loaded, int reverse) {
    settings={seed,version,-64,79,sea,10,28,depth,width,entrances};
    settings.Validate();
    sectionZ=z;
    world.first={firstX,-4,ChunkIndex(z)};
    const int localZ=z-16*world.first.z;
    for (int step=0;step<4;++step) {
        const int col=reverse?3-step:step;
        std::optional<SurfaceTile> surface;
        for(int layer=0;layer<9;++layer) {
            const ChunkCoord coord{firstX+col,layer-4,world.first.z};
            auto& chunk=world.chunks[col*9+layer];
            chunk.loading=step>=loaded;
            if(!chunk.loading)
                chunk.blocks.cells=VoxelTerrain::GenerateChunk(coord,settings,surface);
            for(int y=0;y<16;++y)
                for(int x=0;x<16;++x)
                    section[layer*16+y][col*16+x]=chunk.loading?BlockType::Air:chunk.blocks.GetBlock(x,y,localZ);
        }
    }
    return section;
}

// Replay the saved edits from the web UI with the worker's original loop.
extern "C" void removeCell(int x,int y,int z) {
    const auto [c,p]=Locate({x,y,z});
    const int col=c.x-world.first.x;
    if(col<0||col>=4||c.y< -4||c.y>4||c.z!=world.first.z)return;
    auto& chunk=world.chunks[col*9+c.y+4];
    if(chunk.loading)return;
    auto& cells=chunk.blocks.cells;
    struct Edit { int cell; BlockType type; };
    struct { Edit edits[1]; } job{{{(p.x*16+p.y)*16+p.z,BlockType::Air}}};
    #include "edit.inc"
    if(z==sectionZ)section[y+64][col*16+p.x]=chunk.blocks.GetBlock(p.x,p.y,p.z);
}

// Expose the resident chunks in 16 consecutive X/Y planes. Unlike section,
// this includes edits on both sides of the selected plane.
extern "C" const void* slab() {
    static BlockType data[16][144][64];
    for(int col=0;col<4;++col)for(int layer=0;layer<9;++layer) {
        const auto& chunk=world.chunks[col*9+layer];
        for(int z=0;z<16;++z)for(int y=0;y<16;++y)for(int x=0;x<16;++x)
            data[z][16*layer+y][16*col+x]=chunk.loading?BlockType::Air:chunk.blocks.GetBlock(x,y,z);
    }
    return data;
}

#if STAGE == 8
namespace DirectX::SimpleMath {
    struct Vector3 {
        float x,y,z;
        Vector3 operator+(const Vector3& b)const{return {x+b.x,y+b.y,z+b.z};}
    };
}
#include "Voxels/VoxelRaycast.cpp"
#include "Rendering/WaterSurface.h"

static WaterQuad waterFace(Cell cell,unsigned face) {
    const auto [c,p]=Locate(cell);
    const auto base=FirstCell(c);
    // VoxelMesher.cpp::PackWater packs local (u,row,slice), not XYZ.
    // A unit face has width-1 and height-1 both equal to zero.
    const unsigned u=face<2?p.z:p.x, row=face/2==1?p.z:p.y;
    const unsigned slice=face<2?p.x:face<4?p.y:p.z;
    const unsigned word=u|(row<<4)|(slice<<8)|(face<<20)|(unsigned(Tile::Water)<<23);
    return {{float(base.x),float(base.y),float(base.z)},word};
}

// The caller supplies four integers per face and a scratch area in linear
// memory. Sort by view depth using the engine's exact tie-breaking rules.
struct IndexedDraw : WaterDraw { int index; };
extern "C" void sortWater(int* faces,int count,float dx,float dy,float dz) {
    static_assert(sizeof(IndexedDraw)==24);
    auto* draws=reinterpret_cast<IndexedDraw*>(faces+4*count);
    for(int i=0;i<count;++i) {
        const auto* f=faces+4*i;
        const auto quad=waterFace({f[0],f[1],f[2]},f[3]);
        const auto pos=quad.Center();
        draws[i]={{quad,-(dx*pos.x+dy*pos.y+dz*pos.z)},i};
    }
    std::sort(draws,draws+count);
    for(int i=0;i<count;++i)faces[i]=draws[i].index;
}

extern "C" const int* trace(int x,int z,int through) {
    static int result[2];
    const auto hit=Raycast(world,{float(x),80.f,float(z)},{0,-1,0},{},&settings,
                           through?WaterPick::Through:WaterPick::Surface);
    result[0]=hit?hit->block.y:-65;
    result[1]=hit&&hit->placement?hit->placement->y:-65;
    return result;
}

// Use the original depth and tie-break comparator on the exposed unit faces
// of the cut plane. The section has a fixed view along +Z, so depths are equal.
extern "C" const int* waterOrder(int z) {
    static WaterDraw draws[64*144];
    static int order[1+64*144];
    int count=0;
    for(int y=0;y<144;++y)for(int x=0;x<64;++x)if(section[y][x]==BlockType::Water) {
        const auto quad=waterFace({world.first.x*16+x,y-64,z},4);
        draws[count++]={quad,quad.Center().z};
    }
    std::sort(draws,draws+count);
    order[0]=count;
    for(int i=0;i<count;++i) {
        const auto center=draws[i].quad.Center();
        order[i+1]=(int(center.y)+64)*64+int(center.x)-world.first.x*16;
    }
    return order;
}
#endif
