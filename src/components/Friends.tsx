import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function Friends() {
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [friends, setFriends] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);

  const fetchFriends = async () => {
    try {
      const response = await fetch('/api/friends');
      const data = await response.json();
      setFriends(data);
    } catch (error) {
      console.error('Error fetching friends:', error);
    }
  };

  const fetchPendingRequests = async () => {
    try {
      const response = await fetch('/api/friends/pending');
      const data = await response.json();
      setPendingRequests(data);
    } catch (error) {
      console.error('Error fetching pending requests:', error);
    }
  };

  useEffect(() => {
    fetchFriends();
    fetchPendingRequests();
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`/api/users/search?username=${search}`);
      const data = await response.json();
      setSearchResults(data);
    } catch (error) {
      console.error('Error searching users:', error);
    }
  };

  const handleSendRequest = async (receiverId: number) => {
    try {
      await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiverId }),
      });
      // Maybe provide some feedback to the user
    } catch (error) {
      console.error('Error sending friend request:', error);
    }
  };

  const handleRespondRequest = async (requesterId: number, status: 'accepted' | 'rejected') => {
    try {
      await fetch('/api/friends/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requesterId, status }),
      });
      fetchPendingRequests();
      fetchFriends();
    } catch (error) {
      console.error('Error responding to friend request:', error);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-4">Find Friends</h2>
        <form onSubmit={handleSearch} className="flex">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by username"
            className="w-full p-2 border rounded-l-lg"
          />
          <button type="submit" className="bg-amber-500 text-white px-4 rounded-r-lg hover:bg-amber-600">Search</button>
        </form>
        <div className="mt-4">
          {searchResults.map((user) => (
            <div key={user.id} className="flex justify-between items-center bg-white p-2 rounded shadow">
              <p>{user.username}</p>
              <button onClick={() => handleSendRequest(user.id)} className="bg-amber-500 text-white px-2 py-1 rounded hover:bg-amber-600">Add Friend</button>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-4">Pending Requests</h2>
        {pendingRequests.map((request) => (
          <div key={request.id} className="flex justify-between items-center bg-white p-2 rounded shadow">
            <p>{request.username}</p>
            <div>
              <button onClick={() => handleRespondRequest(request.id, 'accepted')} className="bg-green-500 text-white px-2 py-1 rounded mr-2 hover:bg-green-600">Accept</button>
              <button onClick={() => handleRespondRequest(request.id, 'rejected')} className="bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600">Reject</button>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h2 className="text-2xl font-bold mb-4">Friends</h2>
        {friends.map((friend) => (
          <div key={friend.id} className="flex justify-between items-center bg-white p-2 rounded shadow">
            <p>{friend.username}</p>
            <Link to={`/friend/${friend.id}`} className="bg-amber-500 text-white px-2 py-1 rounded hover:bg-amber-600">Chat</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

