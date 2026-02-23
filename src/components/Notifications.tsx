import { useState, useEffect } from 'react';

export default function Notifications() {
  const [notifications, setNotifications] = useState<any[]>([]);

  const fetchNotifications = async () => {
    try {
      const response = await fetch('/api/notifications');
      const data = await response.json();
      setNotifications(data);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAsRead = async () => {
    try {
      await fetch('/api/notifications/read', { method: 'POST' });
      fetchNotifications();
    } catch (error) {
      console.error('Error marking notifications as read:', error);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Notifications</h2>
        <button onClick={markAsRead} className="text-sm text-amber-600 hover:underline">Mark all as read</button>
      </div>
      <div>
        {notifications.map((notification) => (
          <div key={notification.id} className={`p-3 rounded-lg mb-2 ${notification.is_read ? 'bg-white' : 'bg-amber-100'}`}>
            <p>{notification.type}</p>
            <p className="text-sm text-gray-500">{new Date(notification.created_at).toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

