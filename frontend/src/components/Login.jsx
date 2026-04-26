import React, { useState } from 'react';
import { Activity, ShieldCheck, AlertCircle } from 'lucide-react';
import Card from './ui/Card';

const Login = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await onLogin(email, password);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="absolute top-0 w-full h-1/2 bg-primary/5 blur-[120px] pointer-events-none" />
      
      <div className="mb-8 text-center z-10">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-card border border-gray-800 shadow-xl mb-4">
          <Activity size={32} className="text-primary" />
        </div>
        <h1 className="text-3xl font-bold text-gray-100 tracking-tight">Insider Threat Detection</h1>
        <p className="text-gray-500 mt-2">Secure access portal</p>
      </div>

      <Card className="w-full max-w-md z-10 border-gray-800/60 shadow-2xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-2 text-sm">
              <AlertCircle size={16} />
              {error}
            </div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2.5 text-gray-200 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@insider.local"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">Password</label>
            <input
              type="password"
              required
              className="w-full bg-background border border-gray-800 rounded-lg px-4 py-2.5 text-gray-200 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-primary hover:bg-blue-600 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors shadow-lg shadow-primary/20 mt-6"
          >
            <ShieldCheck size={18} />
            Secure Login
          </button>
        </form>
      </Card>
    </div>
  );
};

export default Login;
