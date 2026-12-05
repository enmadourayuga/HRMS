import React from 'react';

export default function LoginPage({
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  loginLoading,
  onLogin
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 login-gradient text-slate-800">
      <div className="w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border border-slate-700/50 bg-slate-900/80 backdrop-blur-xl">
        <div className="p-8 sm:p-10 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-950">
          {/* Brand Header */}
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
              <i className="fa-solid fa-people-roof text-2xl"></i>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">
                Nexus<span className="text-indigo-400">HR</span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">Enterprise Workforce Portal</p>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-2xl font-bold text-white mb-1.5">Corporate Sign In</h3>
            <p className="text-sm text-slate-400">Enter your credentials to access your account</p>
          </div>

          <form onSubmit={onLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Work Email</label>
              <div className="relative">
                <i className="fa-solid fa-envelope absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm"></i>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={e => setLoginEmail(e.target.value)}
                  required
                  maxLength={254}
                  autoComplete="email"
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="name@company.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm"></i>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  required
                  maxLength={128}
                  autoComplete="current-password"
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold rounded-xl text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 mt-2"
            >
              {loginLoading ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin"></i> Authenticating...
                </>
              ) : (
                <>
                  Sign In <i className="fa-solid fa-arrow-right text-xs"></i>
                </>
              )}
            </button>
          </form>

          <div className="pt-6 mt-8 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span>NexusHR v2.0</span>
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 clock-live-dot"></span> Backend Online
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
