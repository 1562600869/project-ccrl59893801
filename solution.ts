[__claude_meta:1a17e5ac-347d-4065-9413-67ce91185d14__]: #


# Bug 修复：TrackingModal 物流弹窗加载/空状态处理

## 问题分析

根本原因是 `TrackingModal` 组件缺少以下状态处理：
1. **Loading 状态**：接口请求中没有 loading 指示器，组件可能尝试渲染 `undefined` 数据
2. **Empty 状态**：空数组没有对应 UI，导致弹窗内容区域空白
3. **Error 状态**：接口失败时没有错误处理，可能导致组件崩溃

## 修复后的完整代码

// src/types/order.ts
```typescript
export interface Order {
  id: string;
  orderNumber: string;
  status: 'pending' | 'shipped' | 'delivered' | 'cancelled';
  totalAmount: number;
  createdAt: string;
  items: OrderItem[];
}

export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  imageUrl?: string;
}

export interface TrackingEvent {
  id: string;
  timestamp: string;
  location: string;
  description: string;
  status: 'in_transit' | 'arrived' | 'departed' | 'delivered' | 'exception';
}

export interface TrackingData {
  orderId: string;
  carrier: string;
  trackingNumber: string;
  events: TrackingEvent[];
}
```

// src/services/orderService.ts
```typescript
import { Order, TrackingData } from '../types/order';

const API_BASE_URL = '/api';

/**
 * 获取订单历史列表
 */
export async function fetchOrderHistory(): Promise<Order[]> {
  const response = await fetch(`${API_BASE_URL}/orders`);
  if (!response.ok) {
    throw new Error(`获取订单列表失败: ${response.status}`);
  }
  return response.json();
}

/**
 * 获取物流追踪数据
 * @param orderId 订单ID
 * @returns 物流轨迹数据，events 可能为空数组
 */
export async function fetchTrackingData(orderId: string): Promise<TrackingData> {
  const response = await fetch(`${API_BASE_URL}/orders/${orderId}/tracking`);
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('该订单暂无物流信息');
    }
    throw new Error(`获取物流信息失败: ${response.status}`);
  }
  return response.json();
}
```

// src/components/TrackingModal.tsx
```typescript
import React, { useEffect, useState, useCallback } from 'react';
import { TrackingData, TrackingEvent } from '../types/order';
import { fetchTrackingData } from '../services/orderService';

interface TrackingModalProps {
  visible: boolean;
  orderId: string | null;
  onClose: () => void;
}

/**
 * 物流追踪弹窗组件
 * 
 * 修复内容：
 * - 添加 loading 状态显示加载动画
 * - 添加 empty 状态显示"暂无物流信息"
 * - 添加 error 状态显示错误信息并支持重试
 * - 确保弹窗在任何状态下都可以正常关闭
 */
const TrackingModal: React.FC<TrackingModalProps> = ({ visible, orderId, onClose }) => {
  const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadTrackingData = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    setTrackingData(null);

    try {
      const data = await fetchTrackingData(id);
      setTrackingData(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : '获取物流信息时发生未知错误';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // 弹窗打开时加载数据
  useEffect(() => {
    if (visible && orderId) {
      loadTrackingData(orderId);
    }

    // 弹窗关闭时重置状态
    if (!visible) {
      setTrackingData(null);
      setLoading(false);
      setError(null);
    }
  }, [visible, orderId, loadTrackingData]);

  // 不可见时不渲染
  if (!visible) return null;

  const handleRetry = () => {
    if (orderId) {
      loadTrackingData(orderId);
    }
  };

  // 阻止弹窗内部点击事件冒泡关闭弹窗
  const handleContentClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <div className="tracking-modal-overlay" onClick={onClose}>
      <div className="tracking-modal-content" onClick={handleContentClick}>
        {/* 弹窗头部 - 始终显示，确保用户可以关闭 */}
        <div className="tracking-modal-header">
          <h3>物流追踪</h3>
          <button
            className="tracking-modal-close"
            onClick={onClose}
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        {/* 弹窗主体 - 根据状态渲染不同内容 */}
        <div className="tracking-modal-body">
          {/* Loading 状态 */}
          {loading && <LoadingState />}

          {/* Error 状态 */}
          {!loading && error && (
            <ErrorState message={error} onRetry={handleRetry} />
          )}

          {/* Empty 状态：接口成功但物流事件为空 */}
          {!loading && !error && trackingData && trackingData.events.length === 0 && (
            <EmptyState />
          )}

          {/* 正常数据展示 */}
          {!loading && !error && trackingData && trackingData.events.length > 0 && (
            <TrackingTimeline
              carrier={trackingData.carrier}
              trackingNumber={trackingData.trackingNumber}
              events={trackingData.events}
            />
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Loading 加载状态组件
 */
const LoadingState: React.FC = () => (
  <div className="tracking-state tracking-state--loading">
    <div className="tracking-spinner" />
    <p>正在获取物流信息...</p>
  </div>
);

/**
 * Error 错误状态组件
 */
const ErrorState: React.FC<{ message: string; onRetry: () => void }> = ({
  message,
  onRetry,
}) => (
  <div className="tracking-state tracking-state--error">
    <div className="tracking-state-icon">⚠️</div>
    <p className="tracking-state-message">{message}</p>
    <button className="tracking-retry-btn" onClick={onRetry}>
      重新加载
    </button>
  </div>
);

/**
 * Empty 空状态组件
 */
const EmptyState: React.FC = () => (
  <div className="tracking-state tracking-state--empty">
    <div className="tracking-state-icon">📦</div>
    <p className="tracking-state-message">暂无物流信息</p>
    <p className="tracking-state-hint">
      商家可能还未发货，或物流信息尚未更新，请稍后再试。
    </p>
  </div>
);

/**
 * 物流时间线组件
 */
const TrackingTimeline: React.FC<{
  carrier: string;
  trackingNumber: string;
  events: TrackingEvent[];
}> = ({ carrier, trackingNumber, events }) => (
  <div className="tracking-timeline">
    <div className="tracking-summary">
      <span className="tracking-carrier">承运商：{carrier}</span>
      <span className="tracking-number">运单号：{trackingNumber}</span>
    </div>
    <ul className="tracking-events">
      {events.map((event, index) => (
        <li
          key={event.id}
          className={`tracking-event ${index === 0 ? 'tracking-event--latest' : ''}`}
        >
          <div className="tracking-event-dot" />
          <div className="tracking-event-content">
            <p className="tracking-event-desc">{event.description}</p>
            <div className="tracking-event-meta">
              <span className="tracking-event-time">
                {formatTimestamp(event.timestamp)}
              </span>
              {event.location && (
                <span className="tracking-event-location">{event.location}</span>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  </div>
);

/**
 * 格式化时间戳
 */
function formatTimestamp(timestamp: string): string {
  try {
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return timestamp;
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return timestamp;
  }
}

export default TrackingModal;
```

// src/pages/OrderHistory.tsx
```typescript
import React, { useEffect, useState, useCallback } from 'react';
import TrackingModal from '../components/TrackingModal';
import { Order } from '../types/order';
import { fetchOrderHistory } from '../services/orderService';

/**
 * 订单历史页面
 */
const OrderHistory: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [pageLoading, setPageLoading] = useState<boolean>(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // 物流弹窗状态
  const [trackingModalVisible, setTrackingModalVisible] = useState<boolean>(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    setPageLoading(true);
    setPageError(null);
    try {
      const data = await fetchOrderHistory();
      setOrders(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : '加载订单失败';
      setPageError(message);
    } finally {
      setPageLoading(false);
    }
  };

  // 打开物流弹窗
  const handleViewTracking = useCallback((orderId: string) => {
    setSelectedOrderId(orderId);
    setTrackingModalVisible(true);
  }, []);

  // 关闭物流弹窗
  const handleCloseTracking = useCallback(() => {
    setTrackingModalVisible(false);
    setSelectedOrderId(null);
  }, []);

  const getStatusLabel = (status: Order['status']): string => {
    const map: Record<Order['status'], string> = {
      pending: '待发货',
      shipped: '已发货',
      delivered: '已签收',
      cancelled: '已取消',
    };
    return map[status] || status;
  };

  // 页面 loading
  if (pageLoading) {
    return (
      <div className="order-history-page">
        <h2>我的订单</h2>
        <div className="page-loading">加载中...</div>
      </div>
    );
  }

  // 页面 error
  if (pageError) {
    return (
      <div className="order-history-page">
        <h2>我的订单</h2>
        <div className="page-error">
          <p>{pageError}</p>
          <button onClick={loadOrders}>重试</button>
        </div>
      </div>
    );
  }

  return (
    <div className="order-history-page">
      <h2>我的订单</h2>

      {orders.length === 0 ? (
        <div className="order-empty">
          <p>暂无订单记录</p>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <div key={order.id} className="order-card">
              <div className="order-card-header">
                <span className="order-number">订单号：{order.orderNumber}</span>
                <span className={`order-status order-status--${order.status}`}>
                  {getStatusLabel(order.status)}
                </span>
              </div>

              <div className="order-card-items">
                {order.items.map((item) => (
                  <div key={item.id} className="order-item">
                    {item.imageUrl && (
                      <img
                        src={item