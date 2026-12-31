// Сборка в x64 Native Tools Command Prompt for VS
// cl /EHsc /std:c++17 /utf-8 FirstFrustum.cpp user32.lib dxgi.lib d3d12.lib d3dcompiler.lib
#define NOMINMAX
#include <windows.h>
#include <windowsx.h>
#include <algorithm>
#include <d3d12.h>
#include <dxgi1_4.h>
#include <wrl/client.h>
#include <cstdio>
#include <d3dcompiler.h>
#include <cstring>
#include <DirectXMath.h>
#include <chrono>
#include <vector>
#include <cmath>
#include <map>

using Microsoft::WRL::ComPtr;

void Check(HRESULT hr) {
    if (FAILED(hr)) throw hr;
}

// Одно окно. Обработчик сохраняет ввод, рендерер читает его в главном цикле.
bool warm = false, minimized = false, resizePending = false;
float tiles = 1.0f;
float sunAngle = 25.0f;
constexpr int Side = 8;
using Coord = long long;
using Key = std::pair<Coord, Coord>;
int radius = 2;
UINT seed = 42;
bool dirty = true;
bool greedy = true;
bool culling = true;

Coord FloorDiv(Coord value, int size) {
    return value / size - (value % size < 0);
}

int Anchor(Coord x, Coord z) {
    UINT n = UINT(x) * 73856093u ^ UINT(z) * 19349663u ^ seed * 83492791u;
    n = (n ^ (n >> 13)) * 2654435761u;
    return 1 + int((n >> 16) % Side);
}

int Height(Coord wx, Coord wz) {
    constexpr int period = 5;
    Coord x = FloorDiv(wx, period), z = FloorDiv(wz, period);
    int u = int(wx - x * period), v = int(wz - z * period);
    int a = Anchor(x, z) * (period - u) + Anchor(x + 1, z) * u;
    int b = Anchor(x, z + 1) * (period - u) + Anchor(x + 1, z + 1) * u;
    int area = period * period;
    return (a * (period - v) + b * v + area / 2) / area;
}

struct Chunk {
    BYTE blocks[Side * Side * Side]{};

    static int Index(int x, int y, int z) {
        return x + Side * (z + Side * y);
    }

    BYTE Get(int x, int y, int z) const {
        if (x < 0 || y < 0 || z < 0 || x >= Side || y >= Side || z >= Side) return 0;
        return blocks[Index(x, y, z)];
    }

    void Fill(Key key) {
        for (int z = 0; z < Side; ++z)
        for (int x = 0; x < Side; ++x) {
            Coord wx = key.first * Side + x, wz = key.second * Side + z;
            int height = Height(wx, wz);
            for (int y = 0; y < height; ++y) {
                int depth = height - 1 - y;
                BYTE material = depth == 0 ? (height <= 3 ? 4 : 3) : depth <= 2 ? 2 : 1;
                blocks[Index(x, y, z)] = material;
            }
        }
    }

    bool Solid(Key key, int x, int y, int z) const {
        if (y < 0 || y >= Side) return false;
        if (x >= 0 && x < Side && z >= 0 && z < Side)
            return Get(x, y, z) != 0;
        return y < Height(key.first * Side + x, key.second * Side + z);
    }
};

struct Camera {
    Key center{};
    DirectX::XMFLOAT3 eye{4, 11, 4};
    float yaw = 0, pitch = -35;
    bool keys[256]{};
    POINT last{};

    DirectX::XMMATRIX Update(float dt) {
        using namespace DirectX;
        float y = XMConvertToRadians(yaw), p = XMConvertToRadians(pitch);
        auto forward = XMVectorSet(std::sin(y)*std::cos(p), std::sin(p), std::cos(y)*std::cos(p), 0);
        auto up = XMVectorSet(0, 1, 0, 0);
        auto right = XMVector3Normalize(XMVector3Cross(up, forward));
        float longitudinal = float(keys['W'] - keys['S']);
        float lateral = float(keys['D'] - keys['A']);
        auto flat = XMVectorSet(std::sin(y), 0, std::cos(y), 0);
        auto move = XMVectorAdd(XMVectorScale(flat, longitudinal), XMVectorScale(right, lateral));
        auto position = XMLoadFloat3(&eye);
        if (longitudinal || lateral) {
            float step = 8.0f * dt;
            position = XMVectorAdd(position, XMVectorScale(XMVector3Normalize(move), step));
            XMStoreFloat3(&eye, position);
            int dx = int(std::floor(eye.x / Side)), dz = int(std::floor(eye.z / Side));
            center.first += dx;
            center.second += dz;
            eye.x -= float(dx * Side);
            eye.z -= float(dz * Side);
            position = XMLoadFloat3(&eye);
        }
        return XMMatrixLookToLH(position, forward, up);
    }
};
Camera camera;

LRESULT CALLBACK WndProc(HWND hwnd, UINT message, WPARAM wp, LPARAM lp) {
    switch (message) {
    case WM_KEYDOWN:
        if (wp < 256) camera.keys[wp] = true;
        if (wp == 'R' && !(lp & (1L << 30))) { Camera home; home.last = camera.last; camera = home; }
        if (wp == 'T' && !(lp & (1L << 30))) tiles = tiles == 1 ? 2.0f : 1.0f;
        if (wp == VK_LEFT) sunAngle -= 5.0f;
        if (wp == VK_RIGHT) sunAngle += 5.0f;
        if (wp == VK_UP) { seed = (seed + 1) % 100; dirty = true; }
        if (wp == VK_DOWN) { seed = (seed + 99) % 100; dirty = true; }
        if (wp == VK_OEM_PLUS) radius = std::min(radius + 1, 3);
        if (wp == VK_OEM_MINUS) radius = std::max(radius - 1, 1);
        if (wp == 'G' && !(lp & (1L << 30))) { greedy = !greedy; dirty = true; }
        if (wp == 'C' && !(lp & (1L << 30))) culling = !culling;
        return 0;
    case WM_KEYUP:
        if (wp < 256) camera.keys[wp] = false;
        return 0;
    case WM_KILLFOCUS:
        for (auto& key : camera.keys) key = false;
        if (GetCapture() == hwnd) ReleaseCapture();
        return 0;
    case WM_RBUTTONDOWN:
        camera.last = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        SetCapture(hwnd);
        return 0;
    case WM_MOUSEMOVE:
        if (GetCapture() == hwnd && (wp & MK_RBUTTON)) {
            POINT now{GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
            camera.yaw += 0.2f * (now.x - camera.last.x);
            camera.pitch -= 0.2f * (now.y - camera.last.y);
            camera.pitch = std::clamp(camera.pitch, -85.0f, 85.0f);
            camera.last = now;
        }
        return 0;
    case WM_RBUTTONUP:
        if (GetCapture() == hwnd) ReleaseCapture();
        return 0;
    case WM_LBUTTONDOWN:
        warm = !warm;
        return 0;
    case WM_SIZE:
        minimized = wp == SIZE_MINIMIZED || LOWORD(lp) == 0 || HIWORD(lp) == 0;
        resizePending = !minimized;
        return 0;
    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, message, wp, lp);
}

struct Renderer {
    static constexpr UINT count = 2;
    ComPtr<ID3D12Device> device;
    ComPtr<ID3D12CommandQueue> queue;
    ComPtr<IDXGISwapChain3> swap;
    ComPtr<ID3D12DescriptorHeap> heap;
    ComPtr<ID3D12Resource> buffers[count];
    D3D12_CPU_DESCRIPTOR_HANDLE rtv[count]{};
    ComPtr<ID3D12CommandAllocator> allocator;
    ComPtr<ID3D12GraphicsCommandList> list;
    ComPtr<ID3D12Fence> fence;
    UINT64 serial = 0;

    struct Vertex { float position[3]; float uv[2]; float normal[3]; float tint[3]; };
    struct Mesh {
        ComPtr<ID3D12Resource> vertices, indices;
        D3D12_VERTEX_BUFFER_VIEW vb{};
        D3D12_INDEX_BUFFER_VIEW ib{};
        UINT indexCount = 0;
    };
    std::map<Key, Mesh> meshes;
    Key loadedCenter{};
    int loadedRadius = 0;
    ComPtr<ID3D12Resource> texture;
    ComPtr<ID3D12DescriptorHeap> srvHeap;
    ComPtr<ID3D12RootSignature> root;
    ComPtr<ID3D12PipelineState> pso;
    ComPtr<ID3D12DescriptorHeap> depthHeap;
    ComPtr<ID3D12Resource> depth;
    D3D12_CPU_DESCRIPTOR_HANDLE dsv{};
    using Clock = std::chrono::steady_clock;
    Clock::time_point previous = Clock::now();

    // Для учебной сцены оставляем небольшие статические данные в UPLOAD.
    void Upload(const void* data, UINT bytes, ComPtr<ID3D12Resource>& buffer) {
        D3D12_HEAP_PROPERTIES memory{};
        memory.Type = D3D12_HEAP_TYPE_UPLOAD;
        D3D12_RESOURCE_DESC desc{};
        desc.Dimension = D3D12_RESOURCE_DIMENSION_BUFFER;
        desc.Width = bytes;
        desc.Height = desc.DepthOrArraySize = desc.MipLevels = 1;
        desc.SampleDesc.Count = 1;
        desc.Layout = D3D12_TEXTURE_LAYOUT_ROW_MAJOR;
        Check(device->CreateCommittedResource(&memory, D3D12_HEAP_FLAG_NONE, &desc,
            D3D12_RESOURCE_STATE_GENERIC_READ, nullptr, IID_PPV_ARGS(&buffer)));
        D3D12_RANGE noRead{0, 0};
        void* dst;
        Check(buffer->Map(0, &noRead, &dst));
        std::memcpy(dst, data, bytes);
        buffer->Unmap(0, nullptr);
    }

    static constexpr int directions[][3] = {
        {0,0,-1}, {0,0,1}, {0,1,0}, {0,-1,0}, {-1,0,0}, {1,0,0}
    };

    void AppendFace(std::vector<Vertex>& points, std::vector<UINT>& order,
        const int p[3], const int extent[3], int face, BYTE material, int width, int height) {
        const float corners[][3] = {
            {-1,-1,-1}, {-1,1,-1}, {1,1,-1}, {1,-1,-1},
            {-1,-1, 1}, {-1,1, 1}, {1,1, 1}, {1,-1, 1}
        };
        const UINT faces[][4] = {
            {0,1,2,3}, {7,6,5,4}, // передняя и задняя
            {1,5,6,2}, {4,0,3,7}, // верх и низ
            {4,5,1,0}, {3,2,6,7}  // левая и правая
        };
        const float uv[][2] = {{0,1}, {0,0}, {1,0}, {1,1}};
        const float colors[][3] = {
            {0,0,0}, {0.58f,0.61f,0.68f}, {0.77f,0.49f,0.30f},
            {0.52f,0.90f,0.31f}, {1.00f,0.84f,0.53f}
        };
        UINT base = UINT(points.size());
        for (int k = 0; k < 4; ++k) {
            Vertex v{};
            const auto& corner = corners[faces[face][k]];
            for (int axis = 0; axis < 3; ++axis)
                v.position[axis] = float(p[axis]) + (corner[axis] + 1) * 0.5f * extent[axis];
            v.uv[0] = uv[k][0] * width;
            v.uv[1] = uv[k][1] * height;
            for (int axis = 0; axis < 3; ++axis) v.normal[axis] = float(directions[face][axis]);
            std::memcpy(v.tint, colors[material], sizeof(v.tint));
            points.push_back(v);
        }
        for (UINT index : {0u,1u,2u, 0u,2u,3u}) order.push_back(base + index);
    }

    void Build(Key key, Mesh& mesh) {
        Chunk chunk{};
        chunk.Fill(key);
        std::vector<Vertex> points;
        std::vector<UINT> order;
        for (int face = 0; face < 6; ++face) {
            const auto& d = directions[face];
            int axis = face < 2 ? 2 : face < 4 ? 1 : 0;
            int u = axis == 0 ? 2 : 0, v = axis == 1 ? 2 : 1;
            for (int slice = 0; slice < Side; ++slice) {
                BYTE mask[Side][Side]{};
                int p[3]{};
                p[axis] = slice;
                for (int j = 0; j < Side; ++j)
                for (int i = 0; i < Side; ++i) {
                    p[u] = i; p[v] = j;
                    BYTE id = chunk.Get(p[0], p[1], p[2]);
                    if (id && !chunk.Solid(key, p[0] + d[0], p[1] + d[1], p[2] + d[2]))
                        mask[j][i] = id;
                }

                for (int j = 0; j < Side; ++j)
                for (int i = 0; i < Side; ++i) {
                    BYTE id = mask[j][i];
                    if (!id) continue;
                    int w = 1, h = 1;
                    while (greedy && i + w < Side && mask[j][i + w] == id) ++w;
                    while (greedy && j + h < Side) {
                        int k = 0;
                        while (k < w && mask[j + h][i + k] == id) ++k;
                        if (k != w) break;
                        ++h;
                    }
                    for (int row = j; row < j + h; ++row)
                        std::fill_n(&mask[row][i], w, BYTE(0));
                    p[u] = i; p[v] = j;
                    int extent[3] = {1, 1, 1};
                    extent[u] = w; extent[v] = h;
                    AppendFace(points, order, p, extent, face, id, w, h);
                }
            }
        }
        mesh.indexCount = UINT(order.size());
        if (!mesh.indexCount) return;
        UINT vertexBytes = UINT(points.size() * sizeof(Vertex));
        UINT indexBytes = mesh.indexCount * sizeof(UINT);
        Upload(points.data(), vertexBytes, mesh.vertices);
        mesh.vb = {mesh.vertices->GetGPUVirtualAddress(), vertexBytes, sizeof(Vertex)};
        Upload(order.data(), indexBytes, mesh.indices);
        mesh.ib = {mesh.indices->GetGPUVirtualAddress(), indexBytes, DXGI_FORMAT_R32_UINT};
    }

    void Stream(Key center) {
        if (!dirty && center == loadedCenter && radius == loadedRadius) return;
        if (dirty) meshes.clear();
        dirty = false;
        for (auto it = meshes.begin(); it != meshes.end();) {
            auto [x, z] = it->first;
            if (std::abs(x - center.first) > radius || std::abs(z - center.second) > radius)
                it = meshes.erase(it);
            else ++it;
        }
        for (int z = -radius; z <= radius; ++z)
        for (int x = -radius; x <= radius; ++x) {
            Key key{center.first + x, center.second + z};
            auto [it, added] = meshes.try_emplace(key);
            if (added) Build(key, it->second);
        }
        loadedCenter = center;
        loadedRadius = radius;
    }

    void CreateTexture() {
        constexpr UINT side = 16;
        D3D12_RESOURCE_DESC desc{};
        desc.Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D;
        desc.Width = desc.Height = side;
        desc.SampleDesc.Count = desc.DepthOrArraySize = desc.MipLevels = 1;
        desc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
        D3D12_HEAP_PROPERTIES memory{};
        memory.Type = D3D12_HEAP_TYPE_DEFAULT;
        Check(device->CreateCommittedResource(&memory, D3D12_HEAP_FLAG_NONE, &desc,
            D3D12_RESOURCE_STATE_COPY_DEST, nullptr, IID_PPV_ARGS(&texture)));

        D3D12_PLACED_SUBRESOURCE_FOOTPRINT layout{};
        UINT64 bytes;
        device->GetCopyableFootprints(&desc, 0, 1, 0, &layout, nullptr, nullptr, &bytes);
        std::vector<BYTE> pixels(bytes);
        for (UINT y = 0; y < side; ++y) {
            BYTE* row = pixels.data() + layout.Offset + y * layout.Footprint.RowPitch;
            for (UINT x = 0; x < side; ++x) {
                BYTE grain = BYTE(207 + (x * 17 + y * 31 + x * y * 7) % 49);
                if (x == 0 || y == 0) grain = 175;
                const BYTE texel[] = {grain, grain, grain, 255};
                std::memcpy(row + 4*x, texel, 4);
            }
        }
        ComPtr<ID3D12Resource> upload;
        Upload(pixels.data(), UINT(bytes), upload);
        D3D12_TEXTURE_COPY_LOCATION src{}, dst{};
        src.pResource = upload.Get();
        src.Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
        src.PlacedFootprint = layout;
        dst.pResource = texture.Get();
        dst.Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
        dst.SubresourceIndex = 0;
        Check(allocator->Reset());
        Check(list->Reset(allocator.Get(), nullptr));
        list->CopyTextureRegion(&dst, 0, 0, 0, &src, nullptr);
        D3D12_RESOURCE_BARRIER barrier{};
        barrier.Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        barrier.Transition.pResource = texture.Get();
        barrier.Transition.StateBefore = D3D12_RESOURCE_STATE_COPY_DEST;
        barrier.Transition.StateAfter = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
        list->ResourceBarrier(1, &barrier);
        Check(list->Close());
        ID3D12CommandList* batch[] = {list.Get()};
        queue->ExecuteCommandLists(1, batch);
        Check(queue->Signal(fence.Get(), ++serial));
        Check(fence->SetEventOnCompletion(serial, nullptr));

        D3D12_DESCRIPTOR_HEAP_DESC h{};
        h.Type = D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV;
        h.NumDescriptors = 1;
        h.Flags = D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE;
        Check(device->CreateDescriptorHeap(&h, IID_PPV_ARGS(&srvHeap)));
        auto handle = srvHeap->GetCPUDescriptorHandleForHeapStart();
        device->CreateShaderResourceView(texture.Get(), nullptr, handle);
    }

    void CreatePipeline() {
        const char shader[] = R"(
cbuffer Transform : register(b0) {
    row_major float4x4 viewProjection;
    row_major float4x4 model;
    float3 toLight;
    float ambient;
    float tiles;
};
Texture2D albedo : register(t0);
SamplerState nearest : register(s0);
struct Pixel { float4 pos : SV_Position; float2 uv : TEXCOORD; float3 normal : NORMAL; float3 tint : COLOR; };
Pixel VS(float3 pos : POSITION, float2 uv : TEXCOORD, float3 normal : NORMAL, float3 tint : COLOR) {
    Pixel output;
    output.pos = mul(mul(float4(pos, 1), model), viewProjection);
    output.tint = tint;
    output.uv = uv * tiles;
    output.normal = mul(normal, (float3x3)model);
    return output;
}
float4 PS(Pixel input) : SV_Target {
    float3 n = normalize(input.normal);
    float diffuse = saturate(dot(n, normalize(toLight)));
    float shade = ambient + (1 - ambient) * diffuse;
    float3 color = albedo.Sample(nearest, input.uv).rgb * input.tint;
    return float4(color * shade, 1);
}
)";
        auto compile = [&](const char* entry, const char* profile) {
            ComPtr<ID3DBlob> code, errors;
            HRESULT hr = D3DCompile(shader, sizeof(shader)-1, nullptr, nullptr, nullptr,
                entry, profile, 0, 0, &code, &errors);
            if (errors) OutputDebugStringA(static_cast<const char*>(errors->GetBufferPointer()));
            Check(hr);
            return code;
        };
        auto vs = compile("VS", "vs_5_0");
        auto ps = compile("PS", "ps_5_0");

        D3D12_ROOT_SIGNATURE_DESC layout{};
        layout.Flags = D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT;
        D3D12_DESCRIPTOR_RANGE range{D3D12_DESCRIPTOR_RANGE_TYPE_SRV, 1, 0, 0, 0};
        D3D12_ROOT_PARAMETER params[2]{};
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants = {0, 0, 37};
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_ALL;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        params[1].DescriptorTable = {1, &range};
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
        layout.NumParameters = 2;
        layout.pParameters = params;
        D3D12_STATIC_SAMPLER_DESC sampler{};
        sampler.Filter = D3D12_FILTER_MIN_MAG_MIP_POINT;
        sampler.AddressU = sampler.AddressV = sampler.AddressW = D3D12_TEXTURE_ADDRESS_MODE_WRAP;
        sampler.ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        sampler.MaxAnisotropy = 1;
        sampler.ShaderRegister = 0;
        sampler.ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
        layout.NumStaticSamplers = 1;
        layout.pStaticSamplers = &sampler;
        ComPtr<ID3DBlob> signature;
        Check(D3D12SerializeRootSignature(&layout, D3D_ROOT_SIGNATURE_VERSION_1, &signature, nullptr));
        Check(device->CreateRootSignature(0, signature->GetBufferPointer(),
            signature->GetBufferSize(), IID_PPV_ARGS(&root)));

        const D3D12_INPUT_ELEMENT_DESC attributes[] = {
            {"POSITION", 0, DXGI_FORMAT_R32G32B32_FLOAT, 0, 0, D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA, 0},
            {"TEXCOORD", 0, DXGI_FORMAT_R32G32_FLOAT, 0, 12, D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA, 0},
            {"NORMAL", 0, DXGI_FORMAT_R32G32B32_FLOAT, 0, 20, D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA, 0},
            {"COLOR", 0, DXGI_FORMAT_R32G32B32_FLOAT, 0, 32, D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA, 0}
        };
        D3D12_GRAPHICS_PIPELINE_STATE_DESC p{};
        p.pRootSignature = root.Get();
        p.VS = {vs->GetBufferPointer(), vs->GetBufferSize()};
        p.PS = {ps->GetBufferPointer(), ps->GetBufferSize()};
        p.InputLayout = {attributes, 4};
        p.PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
        p.RasterizerState.FillMode = D3D12_FILL_MODE_SOLID;
        p.RasterizerState.CullMode = D3D12_CULL_MODE_BACK;
        p.RasterizerState.DepthClipEnable = TRUE;
        p.BlendState.RenderTarget[0].RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL;
        p.SampleMask = UINT_MAX;
        p.SampleDesc.Count = 1;
        p.NumRenderTargets = 1;
        p.RTVFormats[0] = DXGI_FORMAT_R8G8B8A8_UNORM;
        p.DSVFormat = DXGI_FORMAT_D32_FLOAT;
        p.DepthStencilState.DepthEnable = TRUE;
        p.DepthStencilState.DepthWriteMask = D3D12_DEPTH_WRITE_MASK_ALL;
        p.DepthStencilState.DepthFunc = D3D12_COMPARISON_FUNC_GREATER; // При обратной глубине ближние точки имеют большее значение.
        Check(device->CreateGraphicsPipelineState(&p, IID_PPV_ARGS(&pso)));
    }

    explicit Renderer(HWND hwnd) {
        Check(D3D12CreateDevice(nullptr, D3D_FEATURE_LEVEL_11_0, IID_PPV_ARGS(&device)));
        D3D12_COMMAND_QUEUE_DESC q{};
        q.Type = D3D12_COMMAND_LIST_TYPE_DIRECT;
        Check(device->CreateCommandQueue(&q, IID_PPV_ARGS(&queue)));

        // DXGI связывает очередь с окном. Нулевые Width и Height берутся из окна.
        ComPtr<IDXGIFactory4> factory;
        Check(CreateDXGIFactory2(0, IID_PPV_ARGS(&factory)));
        DXGI_SWAP_CHAIN_DESC1 desc{};
        desc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
        desc.SampleDesc.Count = 1;
        desc.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
        desc.BufferCount = count;
        desc.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
        ComPtr<IDXGISwapChain1> chain;
        Check(factory->CreateSwapChainForHwnd(queue.Get(), hwnd, &desc, nullptr, nullptr, &chain));
        Check(chain.As(&swap));
        Check(factory->MakeWindowAssociation(hwnd, DXGI_MWA_NO_ALT_ENTER));

        D3D12_DESCRIPTOR_HEAP_DESC h{};
        h.Type = D3D12_DESCRIPTOR_HEAP_TYPE_RTV;
        h.NumDescriptors = count;
        Check(device->CreateDescriptorHeap(&h, IID_PPV_ARGS(&heap)));
        h.Type = D3D12_DESCRIPTOR_HEAP_TYPE_DSV;
        h.NumDescriptors = 1;
        Check(device->CreateDescriptorHeap(&h, IID_PPV_ARGS(&depthHeap)));
        dsv = depthHeap->GetCPUDescriptorHandleForHeapStart();
        CreateViews();
        CreatePipeline();

        Check(device->CreateCommandAllocator(q.Type, IID_PPV_ARGS(&allocator)));
        Check(device->CreateCommandList(0, q.Type, allocator.Get(), nullptr, IID_PPV_ARGS(&list)));
        Check(list->Close()); // Новый список уже открыт. Дальше открываем его через Reset.
        Check(device->CreateFence(0, D3D12_FENCE_FLAG_NONE, IID_PPV_ARGS(&fence)));
        CreateTexture();
    }

    void CreateViews() {
        auto handle = heap->GetCPUDescriptorHandleForHeapStart();
        const UINT stride = device->GetDescriptorHandleIncrementSize(D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
        for (UINT i = 0; i < count; ++i) {
            Check(swap->GetBuffer(i, IID_PPV_ARGS(&buffers[i])));
            rtv[i] = handle;
            device->CreateRenderTargetView(buffers[i].Get(), nullptr, handle);
            handle.ptr += stride;
        }
        // Глубина имеет тот же размер, что и цвет. Здесь кадры выполняются по одному.
        auto desc = buffers[0]->GetDesc();
        desc.Format = DXGI_FORMAT_D32_FLOAT;
        desc.Flags = D3D12_RESOURCE_FLAG_ALLOW_DEPTH_STENCIL;
        D3D12_HEAP_PROPERTIES memory{};
        memory.Type = D3D12_HEAP_TYPE_DEFAULT;
        D3D12_CLEAR_VALUE clear{};
        clear.Format = desc.Format;
        clear.DepthStencil.Depth = 0.0f;
        depth.Reset();
        Check(device->CreateCommittedResource(&memory, D3D12_HEAP_FLAG_NONE, &desc,
            D3D12_RESOURCE_STATE_DEPTH_WRITE, &clear, IID_PPV_ARGS(&depth)));
        device->CreateDepthStencilView(depth.Get(), nullptr, dsv);
    }

    void Resize() {
        // Draw уже дождался GPU. Отпускаем ссылки до вызова ResizeBuffers.
        for (auto& buffer : buffers) buffer.Reset();
        Check(swap->ResizeBuffers(count, 0, 0, DXGI_FORMAT_UNKNOWN, 0));
        CreateViews();
    }

    void Transition(UINT i, D3D12_RESOURCE_STATES before, D3D12_RESOURCE_STATES after) {
        D3D12_RESOURCE_BARRIER barrier{};
        barrier.Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        barrier.Transition.pResource = buffers[i].Get();
        barrier.Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
        barrier.Transition.StateBefore = before;
        barrier.Transition.StateAfter = after;
        list->ResourceBarrier(1, &barrier);
    }

    bool Visible(float x, float z, DirectX::FXMMATRIX vp) const {
        using namespace DirectX;
        bool left = true, right = true, bottom = true, top = true;
        bool farOutside = true, nearOutside = true;
        constexpr float eps = 0.00001f;
        for (int i = 0; i < 8; ++i) {
            float px = x + ((i & 1) ? Side : 0);
            float py = (i & 2) ? float(Side) : 0.0f;
            float pz = z + ((i & 4) ? Side : 0);
            XMFLOAT4 q;
            XMStoreFloat4(&q, XMVector4Transform(XMVectorSet(px, py, pz, 1), vp));
            left   &= q.x < -q.w - eps;
            right  &= q.x >  q.w + eps;
            bottom &= q.y < -q.w - eps;
            top    &= q.y >  q.w + eps;
            farOutside  &= q.z < -eps;
            nearOutside &= q.z > q.w + eps;
        }
        return !(left || right || bottom || top || farOutside || nearOutside);
    }

    void Draw(bool useWarmColor) {
        const UINT i = swap->GetCurrentBackBufferIndex();
        Check(allocator->Reset());
        Check(list->Reset(allocator.Get(), nullptr));

        const float blue[] = {0.52f, 0.79f, 0.98f, 1.0f};
        const float orange[] = {0.98f, 0.48f, 0.16f, 1.0f};
        Transition(i, D3D12_RESOURCE_STATE_PRESENT, D3D12_RESOURCE_STATE_RENDER_TARGET);
        list->ClearRenderTargetView(rtv[i], useWarmColor ? orange : blue, 0, nullptr);

        auto size = buffers[i]->GetDesc();
        float w = float(size.Width), h = float(size.Height);
        D3D12_VIEWPORT viewport{0, 0, w, h, 0, 1};
        D3D12_RECT rect{0, 0, LONG(w), LONG(h)};
        list->RSSetViewports(1, &viewport);
        list->RSSetScissorRects(1, &rect);
        list->OMSetRenderTargets(1, &rtv[i], FALSE, &dsv);
        list->SetGraphicsRootSignature(root.Get());
        ID3D12DescriptorHeap* heaps[] = {srvHeap.Get()};
        list->SetDescriptorHeaps(1, heaps);
        list->SetGraphicsRootDescriptorTable(1, srvHeap->GetGPUDescriptorHandleForHeapStart());
        list->SetPipelineState(pso.Get());
        list->IASetPrimitiveTopology(D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        list->ClearDepthStencilView(dsv, D3D12_CLEAR_FLAG_DEPTH, 0, 0, 0, nullptr);

        using namespace DirectX;
        auto now = Clock::now();
        float dt = std::chrono::duration<float>(now - previous).count();
        previous = now;
        auto view = camera.Update(std::min(dt, 0.05f));
        Stream(camera.center);
        auto projection = XMMatrixPerspectiveFovLH(XMConvertToRadians(50.0f), w/h, 100.0f, 0.1f);
        XMFLOAT4X4 viewProjection;
        auto vp = view * projection;
        XMStoreFloat4x4(&viewProjection, vp);
        list->SetGraphicsRoot32BitConstants(0, 16, &viewProjection, 0);
        float a = XMConvertToRadians(sunAngle);
        XMFLOAT4 light{std::sin(a), 1.25f, -std::cos(a), 0.45f};
        list->SetGraphicsRoot32BitConstants(0, 4, &light, 32);
        list->SetGraphicsRoot32BitConstants(0, 1, &tiles, 36);
        for (const auto& [key, mesh] : meshes) {
            if (!mesh.indexCount) continue;
            float x = float(key.first - camera.center.first) * Side;
            float z = float(key.second - camera.center.second) * Side;
            if (culling && !Visible(x, z, vp)) continue;
            XMFLOAT4X4 world;
            XMStoreFloat4x4(&world, XMMatrixTranslation(x, 0, z));
            list->SetGraphicsRoot32BitConstants(0, 16, &world, 16);
            list->IASetVertexBuffers(0, 1, &mesh.vb);
            list->IASetIndexBuffer(&mesh.ib);
            list->DrawIndexedInstanced(mesh.indexCount, 1, 0, 0, 0);
        }

        Transition(i, D3D12_RESOURCE_STATE_RENDER_TARGET, D3D12_RESOURCE_STATE_PRESENT);
        Check(list->Close());

        ID3D12CommandList* batch[] = {list.Get()};
        queue->ExecuteCommandLists(1, batch);
        Check(swap->Present(1, 0));

        // Для простоты используем один аллокатор. nullptr означает ожидание на CPU.
        Check(queue->Signal(fence.Get(), ++serial));
        Check(fence->SetEventOnCompletion(serial, nullptr));
    }
};

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int show) {
    WNDCLASSW wc{};
    wc.hInstance = instance;
    wc.lpfnWndProc = WndProc;
    wc.lpszClassName = L"FirstFrame";
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    if (!RegisterClassW(&wc)) return 1;

    RECT rect{0, 0, 960, 600};
    AdjustWindowRect(&rect, WS_OVERLAPPEDWINDOW, FALSE);
    HWND hwnd = CreateWindowW(wc.lpszClassName, L"FirstFrustum | C — отсечение, G — greedy, WASD, ПКМ, R, +/− радиус",
        WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT,
        rect.right - rect.left, rect.bottom - rect.top, nullptr, nullptr, instance, nullptr);
    if (!hwnd) return 1;

    try {
        Renderer renderer(hwnd);
        ShowWindow(hwnd, show);
        MSG msg{};
        for (;;) {
            if (PeekMessageW(&msg, nullptr, 0, 0, PM_REMOVE)) {
                if (msg.message == WM_QUIT) break;
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            } else if (minimized) {
                WaitMessage();
            } else {
                if (resizePending) {
                    renderer.Resize();
                    resizePending = false;
                }
                renderer.Draw(warm);
            }
        }
    } catch (HRESULT hr) {
        wchar_t error[80];
        swprintf_s(error, L"Direct3D 12 / DXGI — HRESULT 0x%08lX", static_cast<unsigned long>(hr));
        MessageBoxW(nullptr, error, L"FirstFrustum", MB_ICONERROR);
        return 1;
    }
    return 0;
}
