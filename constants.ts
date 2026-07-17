
import { ModelQuota } from './types';

// Export everything from the new split files
export * from './prompts';
export * from './defaultDictionary';

// Cấu hình truy cập ứng dụng (Intro Page)
// Bạn có thể chỉnh sửa mã code và thời hạn ở đây cho tiện dụng
export const ACCESS_CONFIG = {
  // Bật/tắt tính năng yêu cầu nhập code bảo vệ ở màn hình Intro
  REQUIRE_CODE: false,
  
  // Hash SHA-256 của mật khẩu (hex) — không thể đảo ngược thành plaintext
  PASSWORD_HASH: '35b4bc7bbad2bf5a4dc5a7c1a737addff22a2dde98ff50060fe27c4f01db5a22',
  
  // Expiry dạng timestamp UTC (Unix timestamp ms của ngày hết hạn)
  EXPIRY_TS: 1782838740000 // 2026-06-30T23:59:00+07:00
};

// UPDATED v10.9.5: Adjusted RPD Limits to higher values per user request
export const MODEL_CONFIGS: ModelQuota[] = [
  // PRO TIER: High Intelligence
  // Gemini 3.1 Pro: Giới hạn 100 RPD
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro (Siêu cấp)', rpmLimit: 2, rpdLimit: 100, priority: 1 },
  
  // FLASH TIER: High Speed
  // Gemini 3.5 Flash: Giới hạn 500 RPD
  { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash (Kế Tiếp)', rpmLimit: 10, rpdLimit: 500, priority: 3.5 },
  // Gemini 3.0 Flash: Giới hạn 500 RPD
  { id: 'gemini-3-flash-preview', name: 'Gemini 3.0 Flash (Turbo)', rpmLimit: 10, rpdLimit: 500, priority: 4 },
  // Gemini 3.1 Flash Lite: Giới hạn 500 RPD
  { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', rpmLimit: 10, rpdLimit: 500, priority: 4.5 },
  
  // IMAGE TIER
  { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash Image', rpmLimit: 5, rpdLimit: 100, priority: 7 },
];

export const TIER_MODELS = {
    PRO_POOL: ['gemini-3.1-pro-preview'], // Reverted: Keep Pro Pool strict
    FLASH_POOL: ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite'], // Dùng để dịch trong Flash & Auto-Fix
};

export const CONCURRENCY_CONFIG = { 
    FLASH: 3, // Reduced to 3 per user request
    NORMAL: 3, 
    PRO: 2, // Strict serial processing for Pro to avoid TPM hit, bumped to 2 with spacing
    FULL: 3 // Reduced to 3 per user request
};

export const BATCH_SIZE_CONFIG = { FLASH: 5, NORMAL: 5, PRO: 5, FULL: 5 };

// UPDATED: Batch size for repair is fixed at 50 lines to optimize context window and speed
export const REPAIR_CONFIG = { BATCH_SIZE: 50, AGGREGATE_LIMIT: 50, CONCURRENCY: 2 };

export const AVAILABLE_LANGUAGES = ['Tiếng Trung', 'Convert thô', 'Tiếng Anh', 'Tiếng Hàn', 'Tiếng Nhật'];
export const AVAILABLE_GENRES = ['Tiên Hiệp', 'Huyền Huyễn', 'Đô Thị', 'Khoa Huyễn', 'Võng Du', 'Đồng Nhân', 'Kiếm Hiệp', 'Ngôn Tình', 'Dị Giới', 'Mạt Thế', 'Ngự Thú', 'Linh Dị', 'Hệ Thống', 'Hài Hước', 'Fantasy', 'Action', 'Light Novel', 'Isekai'];
export const AVAILABLE_PERSONALITIES = ['Vô sỉ/Cợt nhả', 'Lạnh lùng/Sát phạt', 'Cẩn trọng/Vững vàng', 'Thông minh/Đa mưu'];
export const AVAILABLE_SETTINGS = ['Trung Cổ/Cổ Đại', 'Hiện đại/Đô thị', 'Thập niên 80-90', 'Tương lai/Sci-fi', 'Mạt thế/Zombie', 'Võng Du/Game', 'Phương Tây/Magic'];
export const AVAILABLE_FLOWS = ['Phàm nhân lưu', 'Vô địch lưu', 'Phế vật lưu', 'Hệ thống lưu', 'Xuyên không lưu', 'Vô hạn lưu'];
