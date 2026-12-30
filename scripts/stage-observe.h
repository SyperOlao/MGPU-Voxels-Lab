// Browser-only observation buffer. Never used as an input to generation.
namespace study {
    using namespace Voxels;
#if STAGE == 6
    constexpr int none=-2147483647;
    static bool enabled;
    static std::array<int,10> rows[144];
    static int field(int y,int slot,int value) {
        if(enabled&&y>=-64&&y<80)rows[y+64][slot]=value;
        return value;
    }
    static void masks(int y,unsigned raw,unsigned runs) {
        if(!enabled)return;
        for(int i=0;i<16;++i) {
            rows[y+64+i][7]=int(raw);
            rows[y+64+i][8]=int(runs);
        }
    }
#else
    static int mode,focusX,focusZ,count;
    static std::array<int,13> log[16384];
    extern "C" void watch(int m,int x,int z) {
        mode=m; focusX=x; focusZ=z; count=0;
    }
    extern "C" int events(){return count;}
    extern "C" const void* eventData(){return log;}
    static bool nearFocus(int x,int z) {
        return mode==1&&x>=focusX-12&&x<=focusX+12&&z>=focusZ-12&&z<=focusZ+12;
    }
    static void append(std::array<int,13> row) {
        if(count>=16384)__builtin_trap();
        log[count++]=row;
    }
#if STAGE == 7
    static int line,sweep,ox,oy,oz,a,b,c;
    static void origin(int x,int y,int z,int first,int second,int third){
        ox=x;oy=y;oz=z;a=first;b=second;c=third;sweep=0;
    }
    static void write(Cell base,int x,int y,int z,int type,int before){
        if(nearFocus(base.x+x,base.z+z))
            append({line,base.x+x,base.y+y,base.z+z,type,before,ox,oy,oz,a,b,c,sweep});
    }
#else
    static void water(Cell base,int x,int z,int ground,int first,int last){
        if(first<=last&&nearFocus(base.x+x,base.z+z))
            append({359,base.x+x,base.y,base.z+z,9,0,ground,first,last});
    }
    static void ray(Cell p,bool occupied){
        if(mode==2&&p.x==focusX&&p.z==focusZ)append({62,p.x,p.y,p.z,int(occupied)});
    }
#endif
#endif
}
