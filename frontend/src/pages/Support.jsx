import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, CheckCircle, AlertCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';

export default function Support() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/feedback', {
        method: 'POST',
        body: { message },
      });
      setSubmitted(true);
      setMessage('');
      setTimeout(() => setSubmitted(false), 3000);
    } catch (err) {
      if (err.status === 401) {
        navigate('/auth', { replace: true });
        return;
      }
      setError(err.message);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-800">Support &amp; Feedback</h1>
        <p className="text-slate-500 mt-1">Found a bug or have a suggestion? Let the Admin know.</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        {submitted ? (
          <div className="flex flex-col items-center justify-center py-10 text-emerald-600">
            <CheckCircle size={48} className="mb-4" />
            <h3 className="text-xl font-bold">Feedback Sent!</h3>
            <p className="text-slate-500">Thank you for helping us improve FinForge.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Your Message
              </label>
              <textarea
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows="5"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 focus:ring-1 focus:ring-emerald-500 outline-none"
                placeholder="Describe your issue or share your ideas..."
              ></textarea>
            </div>
            <button
              type="submit"
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-3 px-6 rounded-xl flex items-center gap-2 transition-colors"
            >
              <Send size={18} /> Send Message
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
