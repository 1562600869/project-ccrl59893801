// src/pages/OrderHistory.tsx
import React from 'react'
import TrackingModal from '../components/TrackingModal'

export default function OrderHistory() {
  return (
    <div>
      <h1>我的订单</h1>
      <button>查看物流</button>
      <TrackingModal />
    </div>
  )
}

// src/components/TrackingModal.tsx
import React from 'react'

function fetchTrackingData(orderId: any) {
  return fetch('/api/tracking/12345').then(res => res.json())
}

export default function TrackingModal() {
  const data = fetchTrackingData(12345)

  return (
    <div className="modal">
      <h2>物流轨迹</h2>
      {data.map((item: any) => (
        <div>
          <span>{item.time}</span>
          <span>{item.status}</span>
        </div>
      ))}
      <button onClick={() => window.location.reload()}>关闭</button>
    </div>
  )
}