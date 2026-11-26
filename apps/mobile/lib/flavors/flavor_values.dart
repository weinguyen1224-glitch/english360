import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_template/foundation/extensions/dotenv_ext.dart';

class FlavorValues {
  final String apiBaseUrl;
  final bool showLogs;
  final bool useGoogleFonts;
  final bool renderFontsInTest;

  const FlavorValues({
    required this.apiBaseUrl,
    this.showLogs = false,
    required this.useGoogleFonts,
    required this.renderFontsInTest,
  });

  static FlavorValues fromEnvironment() {
    return FlavorValues(
        apiBaseUrl: resolveBackendBaseUrl(),
        showLogs: dotenv.getBoolOrDefault("SHOW_LOGS", fallback: false),
        useGoogleFonts:
            dotenv.getBoolOrDefault("USE_GOOGLE_FONTS", fallback: true),
        renderFontsInTest:
            dotenv.getBoolOrDefault("RENDER_FONTS_IN_TEST", fallback: false));
  }
}

// Rỗng trong .env coi như chưa đặt, để rơi về localhost khi debug.
String? _envUrl() {
  final v = dotenv.maybeGet('BACKEND_BASE_URL')?.trim();
  return v == null || v.isEmpty ? null : v;
}

/// `--dart-define=BACKEND_BASE_URL` > `.env` BACKEND_BASE_URL > localhost (debug).
/// Release bắt buộc https. Luôn kết thúc bằng '/'.
String resolveBackendBaseUrl(
    {String? configured, bool release = kReleaseMode}) {
  const override = String.fromEnvironment('BACKEND_BASE_URL');
  final fallback = !kIsWeb && defaultTargetPlatform == TargetPlatform.android
      ? 'http://10.0.2.2:3000'
      : 'http://localhost:3000';
  final value = override.isNotEmpty
      ? override
      : (configured ??
          _envUrl() ??
          (release ? '' : fallback));
  final uri = Uri.tryParse(value);
  if (uri == null ||
      !uri.hasAuthority ||
      uri.host.isEmpty ||
      !['http', 'https'].contains(uri.scheme) ||
      uri.userInfo.isNotEmpty ||
      uri.hasQuery ||
      uri.hasFragment ||
      (release && uri.scheme != 'https')) {
    throw StateError(
        'Cấu hình BACKEND_BASE_URL không hợp lệ. Bản release cần HTTPS.');
  }
  return value.endsWith('/') ? value : '$value/';
}
