import React, { useState, useEffect } from 'react';
import { Coffee, ArrowRight } from 'lucide-react';
import { APP_FULL_TITLE } from '../changelog';
import { ACCESS_CONFIG } from '../constants';

export const IntroPage: React.FC<{ onEnter: () => void, isFirstTime?: boolean }> = ({ onEnter, isFirstTime = true }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  
  const verifyCode = async (inputCode: string): Promise<boolean> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(inputCode);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    return hashHex === ACCESS_CONFIG.PASSWORD_HASH;
  };

  const handleEnter = async () => {
    if (!ACCESS_CONFIG.REQUIRE_CODE || !isFirstTime) {
      onEnter();
      return;
    }
    
    if (ACCESS_CONFIG.EXPIRY_TS && Date.now() > ACCESS_CONFIG.EXPIRY_TS) {
      setError('Mã truy cập đã hết hạn.');
      return;
    }

    const isValid = await verifyCode(code);
    if (isValid) {
      setError('');
      onEnter();
    } else {
      setError('Mã truy cập không hợp lệ.');
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-zinc-950 text-slate-200 flex flex-col items-center justify-start pt-12 pb-12 p-4 sm:p-8 font-sans selection:bg-emerald-500/30 overflow-y-auto">
      <div className="max-w-2xl w-full grid gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700 pb-8">
        
        {/* Header */}
        <div className="text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {APP_FULL_TITLE}
          </h1>
          <p className="text-zinc-400 max-w-lg mx-auto">
            Hệ thống hỗ trợ dịch và biên tập truyện chuyên nghiệp bằng AI.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 mt-4 text-zinc-400 font-medium">
            <span className="text-xs sm:text-sm bg-zinc-800/50 px-3 py-1.5 rounded-full border border-zinc-800">Công cụ được thiết kế bởi AI</span>
            <span className="text-xs sm:text-sm bg-zinc-800/50 px-3 py-1.5 rounded-full border border-zinc-800">Ý tưởng: Nguyễn Trí Hiếu</span>
          </div>
        </div>

        {/* Access Control Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-black/50">
          <div className="w-full flex flex-col items-center justify-center gap-5">
            {/* Security Code Input (Hidden if inside App) */}
            {isFirstTime && ACCESS_CONFIG.REQUIRE_CODE && (
              <div className="w-full">
                <input
                  type="password"
                  placeholder="Nhập mã bảo vệ"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleEnter()}
                  className="w-full px-4 py-4 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/50 text-white placeholder-zinc-500 font-mono text-center tracking-widest transition-all text-2xl"
                />
              </div>
            )}

            {/* Enter Button */}
            <button 
              onClick={handleEnter}
              className="w-full group relative flex items-center justify-center gap-3 px-8 py-4 bg-white text-zinc-950 hover:bg-zinc-100 rounded-xl font-bold text-lg transition-all hover:scale-[1.02] hover:shadow-[0_0_40px_-10px_rgba(255,255,255,0.5)] active:scale-[0.98] shrink-0"
            >
              Vào Ứng Dụng
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            
            {/* Error Message */}
            {error && (
              <p className="text-red-400 text-sm font-medium animate-in fade-in">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Donate Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl shadow-black/50">
          <div className="flex flex-col items-center text-center space-y-2">
            {/* Coffee Icon */}
            <div className="w-14 h-14 shrink-0 bg-amber-500/10 rounded-2xl flex items-center justify-center border border-amber-500/20 mb-2">
              <Coffee className="w-7 h-7 text-amber-500" />
            </div>

            <h3 className="text-xl font-semibold text-zinc-100 pt-2">
              Donate (Ủng hộ tác giả)
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-sm">
              Nếu bạn thấy bộ công cụ này hữu ích, hãy mời mình một cốc cà phê để mình có thêm động lực duy trì và phát triển nhé. Cảm ơn tấm lòng của bạn!
            </p>
          </div>
          
          <div className="flex flex-col items-center gap-6 py-6 bg-zinc-950/50 rounded-2xl border border-zinc-800/50 shadow-inner">
            <div className="text-center space-y-1.5">
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">Ngân Hàng Vietcombank</p>
              <p className="text-lg font-bold text-zinc-100 uppercase tracking-tight">NGUYEN TRI HIEU</p>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-500/10 rounded-full border border-emerald-500/20 mt-1">
                <span className="text-lg font-mono text-emerald-400 font-bold tracking-wider">1024391585</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-3xl shadow-2xl shadow-emerald-500/10 transform transition hover:scale-[1.02] duration-300">
              <div className="relative group">
                <img 
                  src="https://img.vietqr.io/image/970436-1024391585-compact2.png" 
                  alt="VietQR Donate" 
                  className="w-56 h-56 object-contain rounded-xl"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://img.vietqr.io/image/vietcombank-1024391585-compact2.png';
                  }}
                />
                <div className="absolute inset-0 border-4 border-white rounded-xl pointer-events-none"></div>
              </div>
            </div>
            
            <p className="text-xs text-zinc-600 font-medium tracking-widest">QUÉT MÃ ĐỂ CHUYỂN KHOẢN</p>
            
            {/* Telegram Contact Info */}
            <div className="flex flex-col items-center text-center space-y-1.5 pt-4 border-t border-zinc-800 w-full px-4">
              <p className="text-sm text-zinc-300">
                Inb liên hệ tham gia nhóm donate để nhận link cập nhật tính năng và model mới nhất.
              </p>
              <a 
                href="https://t.me/trihieu259" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors flex items-center gap-1.5"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
                </svg>
                t.me/trihieu259
              </a>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
