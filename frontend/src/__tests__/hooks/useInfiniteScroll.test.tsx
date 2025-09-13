import { renderHook } from '@testing-library/react';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';

// Mock IntersectionObserver
const mockIntersectionObserver = jest.fn();
mockIntersectionObserver.mockReturnValue({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
});
window.IntersectionObserver = mockIntersectionObserver;

// Mock DOM methods
Object.defineProperty(document, 'documentElement', {
  value: {
    scrollTop: 0,
    scrollHeight: 1000,
    clientHeight: 800,
  },
  writable: true,
});

Object.defineProperty(document.body, {
  scrollTop: 0,
  scrollHeight: 1000,
});

Object.defineProperty(window, 'innerHeight', {
  value: 800,
  writable: true,
});

describe('useInfiniteScroll', () => {
  const mockOnLoadMore = jest.fn();
  let mockObserver: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockObserver = {
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn(),
    };
    mockIntersectionObserver.mockReturnValue(mockObserver);

    // Reset DOM properties
    document.documentElement.scrollTop = 0;
    document.documentElement.scrollHeight = 1000;
    document.documentElement.clientHeight = 800;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Scroll Event Handling', () => {
    it('adds scroll event listeners on mount', () => {
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      expect(addEventListenerSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
      expect(addEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    });

    it('removes scroll event listeners on unmount', () => {
      const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');

      const { unmount } = renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    });

    it('calls onLoadMore when scroll threshold is reached', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
          threshold: 200,
        })
      );

      // Simulate scroll near bottom (within threshold)
      document.documentElement.scrollTop = 100; // scrollTop + clientHeight (800) = 900, scrollHeight - threshold = 800
      document.documentElement.scrollHeight = 1000;
      document.documentElement.clientHeight = 800;

      // Trigger scroll event
      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);

      expect(mockOnLoadMore).toHaveBeenCalledTimes(1);
    });

    it('does not call onLoadMore when not near threshold', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
          threshold: 200,
        })
      );

      // Simulate scroll far from bottom
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollHeight = 1000;
      document.documentElement.clientHeight = 800;

      // Trigger scroll event
      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);

      expect(mockOnLoadMore).not.toHaveBeenCalled();
    });

    it('does not call onLoadMore when loading is true', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: true,
          onLoadMore: mockOnLoadMore,
          threshold: 200,
        })
      );

      // Simulate scroll near bottom
      document.documentElement.scrollTop = 100;
      document.documentElement.scrollHeight = 1000;
      document.documentElement.clientHeight = 800;

      // Trigger scroll event
      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);

      expect(mockOnLoadMore).not.toHaveBeenCalled();
    });

    it('does not call onLoadMore when hasMore is false', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: false,
          loading: false,
          onLoadMore: mockOnLoadMore,
          threshold: 200,
        })
      );

      // Simulate scroll near bottom
      document.documentElement.scrollTop = 100;
      document.documentElement.scrollHeight = 1000;
      document.documentElement.clientHeight = 800;

      // Trigger scroll event
      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);

      expect(mockOnLoadMore).not.toHaveBeenCalled();
    });
  });

  describe('Intersection Observer', () => {
    beforeEach(() => {
      // Mock querySelector to return a mock element
      jest.spyOn(document, 'querySelector').mockReturnValue({
        appendChild: jest.fn(),
        removeChild: jest.fn(),
      } as any);

      // Mock createElement
      jest.spyOn(document, 'createElement').mockReturnValue({
        style: {},
        setAttribute: jest.fn(),
        parentNode: {
          removeChild: jest.fn(),
        },
      } as any);
    });

    it('creates IntersectionObserver when hasMore is true', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      expect(mockIntersectionObserver).toHaveBeenCalledWith(
        expect.any(Function),
        {
          rootMargin: '0px',
          threshold: 0,
        }
      );
    });

    it('does not create IntersectionObserver when hasMore is false', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: false,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      expect(mockIntersectionObserver).not.toHaveBeenCalled();
    });

    it('does not create IntersectionObserver when loading is true', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: true,
          onLoadMore: mockOnLoadMore,
        })
      );

      expect(mockIntersectionObserver).not.toHaveBeenCalled();
    });

    it('calls onLoadMore when sentinel intersects', () => {
      let intersectionCallback: (entries: any[]) => void;

      mockIntersectionObserver.mockImplementation((callback) => {
        intersectionCallback = callback;
        return mockObserver;
      });

      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      // Simulate intersection
      intersectionCallback!([{ isIntersecting: true }]);

      expect(mockOnLoadMore).toHaveBeenCalledTimes(1);
    });

    it('does not call onLoadMore when sentinel is not intersecting', () => {
      let intersectionCallback: (entries: any[]) => void;

      mockIntersectionObserver.mockImplementation((callback) => {
        intersectionCallback = callback;
        return mockObserver;
      });

      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      // Simulate no intersection
      intersectionCallback!([{ isIntersecting: false }]);

      expect(mockOnLoadMore).not.toHaveBeenCalled();
    });

    it('disconnects observer on unmount', () => {
      const { unmount } = renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      unmount();

      expect(mockObserver.disconnect).toHaveBeenCalledTimes(1);
    });

    it('uses custom rootMargin when provided', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
          rootMargin: '100px',
        })
      );

      expect(mockIntersectionObserver).toHaveBeenCalledWith(
        expect.any(Function),
        {
          rootMargin: '100px',
          threshold: 0,
        }
      );
    });
  });

  describe('Throttling', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('throttles scroll events', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
          threshold: 200,
        })
      );

      // Set up scroll position to trigger load more
      document.documentElement.scrollTop = 100;
      document.documentElement.scrollHeight = 1000;
      document.documentElement.clientHeight = 800;

      // Trigger multiple scroll events rapidly
      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);
      window.dispatchEvent(scrollEvent);
      window.dispatchEvent(scrollEvent);

      // Should only be called once immediately
      expect(mockOnLoadMore).toHaveBeenCalledTimes(1);

      // Fast forward time
      jest.advanceTimersByTime(200);

      // Should not be called again since position hasn't changed
      expect(mockOnLoadMore).toHaveBeenCalledTimes(1);
    });
  });

  describe('Custom Threshold', () => {
    it('uses custom threshold value', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
          threshold: 500,
        })
      );

      // Set scroll position within custom threshold
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollHeight = 1000;
      document.documentElement.clientHeight = 800;

      // scrollTop (0) + clientHeight (800) = 800
      // scrollHeight (1000) - threshold (500) = 500
      // 800 >= 500, so should trigger

      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);

      expect(mockOnLoadMore).toHaveBeenCalledTimes(1);
    });

    it('uses default threshold when not provided', () => {
      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
        })
      );

      // Set scroll position within default threshold (200)
      document.documentElement.scrollTop = 100;
      document.documentElement.scrollHeight = 1000;
      document.documentElement.clientHeight = 800;

      // scrollTop (100) + clientHeight (800) = 900
      // scrollHeight (1000) - threshold (200) = 800
      // 900 >= 800, so should trigger

      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);

      expect(mockOnLoadMore).toHaveBeenCalledTimes(1);
    });
  });

  describe('Edge Cases', () => {
    it('handles missing feed container gracefully', () => {
      jest.spyOn(document, 'querySelector').mockReturnValue(null);

      expect(() => {
        renderHook(() =>
          useInfiniteScroll({
            hasMore: true,
            loading: false,
            onLoadMore: mockOnLoadMore,
          })
        );
      }).not.toThrow();

      expect(mockIntersectionObserver).not.toHaveBeenCalled();
    });

    it('handles document.body fallback for scroll properties', () => {
      // Mock documentElement to be null/undefined for some properties
      Object.defineProperty(document, 'documentElement', {
        value: {
          scrollTop: undefined,
          scrollHeight: undefined,
          clientHeight: undefined,
        },
        writable: true,
      });

      Object.defineProperty(document, 'body', {
        value: {
          scrollTop: 100,
          scrollHeight: 1000,
        },
        writable: true,
      });

      renderHook(() =>
        useInfiniteScroll({
          hasMore: true,
          loading: false,
          onLoadMore: mockOnLoadMore,
          threshold: 200,
        })
      );

      const scrollEvent = new Event('scroll');
      window.dispatchEvent(scrollEvent);

      // Should handle fallback gracefully
      expect(mockOnLoadMore).toHaveBeenCalledTimes(1);
    });
  });
});