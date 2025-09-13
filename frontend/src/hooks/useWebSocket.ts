import { useEffect, useRef, useCallback } from 'react';

interface UseWebSocketReturn {
  subscribe: (channel: string, callback: (data: any) => void) => void;
  unsubscribe: (channel: string) => void;
  send: (data: any) => void;
  isConnected: boolean;
}

export const useWebSocket = (url?: string): UseWebSocketReturn => {
  const wsRef = useRef<WebSocket | null>(null);
  const subscriptionsRef = useRef<Map<string, (data: any) => void>>(new Map());
  const isConnectedRef = useRef(false);

  const connect = useCallback(() => {
    if (!url) return;

    try {
      wsRef.current = new WebSocket(url);

      wsRef.current.onopen = () => {
        isConnectedRef.current = true;
        console.log('WebSocket connected');
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const { channel, payload } = data;

          const callback = subscriptionsRef.current.get(channel);
          if (callback) {
            callback(payload);
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      wsRef.current.onclose = () => {
        isConnectedRef.current = false;
        console.log('WebSocket disconnected');
        
        // Attempt to reconnect after 3 seconds
        setTimeout(() => {
          if (subscriptionsRef.current.size > 0) {
            connect();
          }
        }, 3000);
      };

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
    }
  }, [url]);

  const subscribe = useCallback((channel: string, callback: (data: any) => void) => {
    subscriptionsRef.current.set(channel, callback);
    
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      connect();
    }

    // Send subscription message to server
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'subscribe',
        channel
      }));
    }
  }, [connect]);

  const unsubscribe = useCallback((channel: string) => {
    subscriptionsRef.current.delete(channel);

    // Send unsubscription message to server
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'unsubscribe',
        channel
      }));
    }

    // Close connection if no more subscriptions
    if (subscriptionsRef.current.size === 0 && wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
      isConnectedRef.current = false;
    }
  }, []);

  const send = useCallback((data: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return {
    subscribe,
    unsubscribe,
    send,
    isConnected: isConnectedRef.current
  };
};