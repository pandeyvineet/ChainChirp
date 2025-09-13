import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { WebSocketProvider, useWebSocket } from '../../providers/WebSocketProvider';

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;

  constructor(public url: string) {
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.(new Event('open'));
    }, 0);
  }

  send(data: string) {
    // Mock send implementation
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.(new CloseEvent('close'));
  }
}

// Replace global WebSocket with mock
(global as any).WebSocket = MockWebSocket;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <WebSocketProvider>{children}</WebSocketProvider>
);

describe('useWebSocket', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('connects to WebSocket on mount', async () => {
    const { result } = renderHook(() => useWebSocket(), { wrapper });

    expect(result.current.socket).toBeNull();
    expect(result.current.isConnected).toBe(false);

    // Wait for connection
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    expect(result.current.isConnected).toBe(true);
    expect(result.current.socket).toBeInstanceOf(MockWebSocket);
  });

  it('allows subscribing to events', async () => {
    const { result } = renderHook(() => useWebSocket(), { wrapper });

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    const callback = jest.fn();
    let unsubscribe: (() => void) | undefined;

    act(() => {
      unsubscribe = result.current.subscribe('test-event', callback);
    });

    // Simulate receiving a message
    act(() => {
      const mockMessage = {
        data: JSON.stringify({
          type: 'test-event',
          data: { message: 'Hello World' }
        })
      } as MessageEvent;

      result.current.socket?.onmessage?.(mockMessage);
    });

    expect(callback).toHaveBeenCalledWith({ message: 'Hello World' });

    // Test unsubscribe
    act(() => {
      unsubscribe?.();
    });

    // Simulate another message
    act(() => {
      const mockMessage = {
        data: JSON.stringify({
          type: 'test-event',
          data: { message: 'Hello Again' }
        })
      } as MessageEvent;

      result.current.socket?.onmessage?.(mockMessage);
    });

    // Callback should not be called again after unsubscribe
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('allows emitting events', async () => {
    const { result } = renderHook(() => useWebSocket(), { wrapper });

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    const mockSend = jest.fn();
    if (result.current.socket) {
      (result.current.socket as any).send = mockSend;
    }

    act(() => {
      result.current.emit('test-event', { message: 'Hello' });
    });

    expect(mockSend).toHaveBeenCalledWith(
      JSON.stringify({
        type: 'test-event',
        data: { message: 'Hello' }
      })
    );
  });

  it('handles connection errors gracefully', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    const { result } = renderHook(() => useWebSocket(), { wrapper });

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    // Simulate error
    act(() => {
      result.current.socket?.onerror?.(new Event('error'));
    });

    expect(consoleSpy).toHaveBeenCalledWith('WebSocket error:', expect.any(Event));

    consoleSpy.mockRestore();
  });

  it('handles malformed messages gracefully', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    const { result } = renderHook(() => useWebSocket(), { wrapper });

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    // Simulate malformed message
    act(() => {
      const mockMessage = {
        data: 'invalid json'
      } as MessageEvent;

      result.current.socket?.onmessage?.(mockMessage);
    });

    expect(consoleSpy).toHaveBeenCalledWith('Error parsing WebSocket message:', expect.any(Error));

    consoleSpy.mockRestore();
  });

  it('prevents emitting when not connected', () => {
    const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
    const { result } = renderHook(() => useWebSocket(), { wrapper });

    // Try to emit before connection is established
    act(() => {
      result.current.emit('test-event', { message: 'Hello' });
    });

    expect(consoleSpy).toHaveBeenCalledWith(
      'WebSocket not connected. Cannot emit event:',
      'test-event'
    );

    consoleSpy.mockRestore();
  });
});