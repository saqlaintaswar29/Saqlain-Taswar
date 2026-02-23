export default function Comment({ comment }: { comment: any }) {
  return (
    <div className="bg-gray-100 p-3 rounded-lg mt-2">
      <div className="flex items-center mb-1">
        <img src={comment.avatar_url || 'https://i.pravatar.cc/30'} alt={comment.username} className="w-8 h-8 rounded-full mr-2" />
        <div>
          <p className="font-bold text-sm">{comment.username}</p>
          <p className="text-xs text-gray-500">{new Date(comment.created_at).toLocaleString()}</p>
        </div>
      </div>
      <p className="text-sm">{comment.content}</p>
    </div>
  );
}
