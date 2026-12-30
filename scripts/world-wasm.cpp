// Freestanding equivalents of the small STL subset used by VoxelTerrain::Column.
#define INT_MIN (-2147483647 - 1)
namespace portable {
    using uint8_t = unsigned char;
    using int16_t = short;
    using uint32_t = unsigned;
    using int64_t = long long;
    int abs(int a) { return __builtin_abs(a); }
    int min(int a, int b) { return a < b ? a : b; }
    int max(int a, int b) { return a > b ? a : b; }
    int clamp(int a, int lo, int hi) { return a < lo ? lo : a > hi ? hi : a; }
    template<class T, int N> struct array {
        T data[N];
        const T* begin() const { return data; }
        const T* end() const { return data + N; }
        T& operator[](int i) { return data[i]; }
        const T& operator[](int i) const { return data[i]; }
    };
    const int* max_element(const int* first, const int* last) {
        auto best = first;
        for (auto i = first + 1; i < last; ++i) if (*i > *best) best = i;
        return best;
    }
}
#include "terrain.inc"

using namespace Voxels;
extern "C" const SurfaceColumn* sample(int x, int z, unsigned seed, unsigned version, int step, int amplitude) {
    static SurfaceColumn result;
    static_assert(sizeof(SurfaceColumn) == 18);
    result = VoxelTerrain::Column(x,z,{seed,version,-64,79,7,step,amplitude});
    return &result;
}
extern "C" unsigned layer(BlockType block, int normalY) { return TextureLayer(block,normalY); }
extern "C" bool visible(BlockType owner, BlockType other) { return VisibleFace(owner,other); }
