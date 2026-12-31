// Сборка в x64 Native Tools Command Prompt for VS
// cl /EHsc /std:c++17 /utf-8 FirstFrame.cpp user32.lib dxgi.lib d3d12.lib
#include <windows.h>
#include <d3d12.h>
#include <dxgi1_4.h>
#include <wrl/client.h>
#include <cstdio>

using Microsoft::WRL::ComPtr;

void Check(HRESULT hr) {
    if (FAILED(hr)) throw hr;
}

// Одно окно. Обработчик сохраняет ввод, рендерер читает его в главном цикле.
bool warm = false, minimized = false, resizePending = false;

LRESULT CALLBACK WndProc(HWND hwnd, UINT message, WPARAM wp, LPARAM lp) {
    switch (message) {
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
        CreateViews();

        Check(device->CreateCommandAllocator(q.Type, IID_PPV_ARGS(&allocator)));
        Check(device->CreateCommandList(0, q.Type, allocator.Get(), nullptr, IID_PPV_ARGS(&list)));
        Check(list->Close()); // Новый список уже открыт. Дальше открываем его через Reset.
        Check(device->CreateFence(0, D3D12_FENCE_FLAG_NONE, IID_PPV_ARGS(&fence)));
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

    void Draw(bool useWarmColor) {
        const UINT i = swap->GetCurrentBackBufferIndex();
        Check(allocator->Reset());
        Check(list->Reset(allocator.Get(), nullptr));

        const float blue[] = {0.06f, 0.35f, 0.86f, 1.0f};
        const float orange[] = {0.98f, 0.48f, 0.16f, 1.0f};
        Transition(i, D3D12_RESOURCE_STATE_PRESENT, D3D12_RESOURCE_STATE_RENDER_TARGET);
        list->ClearRenderTargetView(rtv[i], useWarmColor ? orange : blue, 0, nullptr);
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
    HWND hwnd = CreateWindowW(wc.lpszClassName, L"Direct3D 12 | Щёлкни, чтобы сменить цвет",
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
        MessageBoxW(nullptr, error, L"FirstFrame", MB_ICONERROR);
        return 1;
    }
    return 0;
}
