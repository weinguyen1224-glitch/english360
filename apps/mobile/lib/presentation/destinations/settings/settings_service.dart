import 'package:dio/dio.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:get_it/get_it.dart';

class SettingsSyncException implements Exception {
  final String message;
  const SettingsSyncException(this.message);
}

class SettingsRemoteService {
  final Dio _dio;

  const SettingsRemoteService({required Dio dio}) : _dio = dio;

  factory SettingsRemoteService.fromGetIt() {
    if (GetIt.I.isRegistered<SettingsRemoteService>()) {
      return GetIt.I<SettingsRemoteService>();
    }
    return SettingsRemoteService(dio: GetIt.I<Dio>());
  }

  /// Đồng bộ cài đặt lên `PATCH /users/me`. Trả về `true` nếu server nhận,
  /// `false` nếu endpoint chưa sẵn sàng (404) để app vẫn lưu local bình thường.
  Future<bool> syncToServer(UserSettings settings) async {
    try {
      await _dio.patch<Object?>('users/me', data: settings.toPatchPayload());
      return true;
    } on DioException catch (error) {
      if (error.response?.statusCode == 404) {
        return false;
      }
      throw SettingsSyncException(
        'Đã lưu trên máy nhưng chưa đồng bộ được lên máy chủ (${error.response?.statusCode ?? 'mạng'}).',
      );
    }
  }
}
