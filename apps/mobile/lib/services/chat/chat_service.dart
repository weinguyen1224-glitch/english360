import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';

class ChatFailure implements Exception {
  final String message;
  const ChatFailure(this.message);
}

class ChatConversation {
  final String id;
  final String title;
  final DateTime? updatedAt;

  const ChatConversation(
      {required this.id, required this.title, this.updatedAt});

  factory ChatConversation.fromJson(Map<String, dynamic> json) =>
      ChatConversation(
        id: json['id'].toString(),
        title: (json['title'] as String?)?.trim().isNotEmpty == true
            ? json['title'] as String
            : 'Cuộc trò chuyện',
        updatedAt: DateTime.tryParse(
            (json['updatedAt'] ?? json['createdAt'] ?? '').toString()),
      );
}

class ChatHistoryMessage {
  final String id;
  final String role;
  final String content;

  const ChatHistoryMessage(
      {required this.id, required this.role, required this.content});

  factory ChatHistoryMessage.fromJson(Map<String, dynamic> json) =>
      ChatHistoryMessage(
        id: json['id'].toString(),
        role: json['role'] == 'user' ? 'user' : 'assistant',
        content: (json['content'] ?? '').toString(),
      );
}

class ChatQuiz {
  final String topic;
  final int count;
  const ChatQuiz(this.topic, this.count);
}

/// One parsed SSE `data:` payload.
class ChatStreamEvent {
  final String? delta;
  final bool done;
  final String? messageId;
  final List<String> suggestions;
  final ChatQuiz? quiz;
  final String? error;

  const ChatStreamEvent({
    this.delta,
    this.done = false,
    this.messageId,
    this.suggestions = const [],
    this.quiz,
    this.error,
  });

  factory ChatStreamEvent.fromJson(Map<String, dynamic> json) {
    final quiz = json['quiz'];
    return ChatStreamEvent(
      delta: json['delta'] as String?,
      done: json['done'] == true,
      messageId: json['messageId']?.toString(),
      suggestions:
          (json['suggestions'] as List?)?.map((e) => e.toString()).toList() ??
              const [],
      quiz: quiz is Map && quiz['topic'] != null
          ? ChatQuiz(
              quiz['topic'].toString(), (quiz['count'] as num?)?.toInt() ?? 10)
          : null,
      error: json['error']?.toString(),
    );
  }
}

class ChatRemoteService {
  static const notFoundMessage = 'Không tìm thấy cuộc trò chuyện.';

  final Dio _dio;

  const ChatRemoteService({required Dio dio}) : _dio = dio;

  factory ChatRemoteService.fromGetIt() {
    if (GetIt.I.isRegistered<ChatRemoteService>()) {
      return GetIt.I<ChatRemoteService>();
    }
    return ChatRemoteService(dio: GetIt.I<Dio>());
  }

  Future<ChatConversation> createConversation({String? title}) =>
      _guard(() async {
        final res = await _dio.post<Object?>(
          'chat/conversations',
          data: {if (title != null && title.isNotEmpty) 'title': title},
        );
        return ChatConversation.fromJson(_unwrapMap(res.data));
      });

  Future<List<ChatConversation>> listConversations() => _guard(() async {
        final res = await _dio.get<Object?>('chat/conversations');
        return _unwrapList(res.data).map(ChatConversation.fromJson).toList();
      });

  Future<List<ChatHistoryMessage>> listMessages(String conversationId) =>
      _guard(() async {
        final res = await _dio
            .get<Object?>('chat/conversations/$conversationId/messages');
        return _unwrapList(res.data).map(ChatHistoryMessage.fromJson).toList();
      });

  /// Streams SSE events. Throws [ChatFailure] on HTTP/network errors,
  /// including when the stream ends before a `done` event.
  Stream<ChatStreamEvent> sendMessage({
    required String conversationId,
    required String content,
    required String explainLang,
    String? grammarSlug,
    String? questionId,
  }) async* {
    final Response<ResponseBody> res;
    try {
      res = await _dio.post<ResponseBody>(
        'chat/conversations/$conversationId/messages',
        data: {
          'content': content,
          if (grammarSlug != null || questionId != null)
            'context': {
              if (grammarSlug != null) 'grammarSlug': grammarSlug,
              if (questionId != null) 'questionId': questionId,
            },
          'explainLang': explainLang,
        },
        options: Options(
          responseType: ResponseType.stream,
          headers: {'Accept': 'text/event-stream'},
          receiveTimeout: const Duration(minutes: 3),
        ),
      );
    } on DioException catch (e) {
      throw ChatFailure(_mapDioError(e));
    }

    var finished = false;
    try {
      // LineSplitter buffers partial lines across chunks.
      final lines = res.data!.stream
          .cast<List<int>>()
          .transform(utf8.decoder)
          .transform(const LineSplitter());
      await for (final line in lines) {
        if (!line.startsWith('data:')) continue;
        final payload = line.substring(5).trim();
        if (payload.isEmpty || payload == '[DONE]') continue;
        final Object? json;
        try {
          json = jsonDecode(payload);
        } on FormatException {
          continue;
        }
        if (json is! Map<String, dynamic>) continue;
        final event = ChatStreamEvent.fromJson(json);
        if (event.error != null) throw ChatFailure(event.error!);
        yield event;
        if (event.done) {
          finished = true;
          break;
        }
      }
    } on ChatFailure {
      rethrow;
    } catch (_) {
      throw const ChatFailure('Mất kết nối khi đang nhận câu trả lời.');
    }
    if (!finished) {
      throw const ChatFailure('Kết nối bị gián đoạn trước khi trả lời xong.');
    }
  }

  Future<T> _guard<T>(Future<T> Function() run) async {
    try {
      return await run();
    } on DioException catch (e) {
      throw ChatFailure(_mapDioError(e));
    } on ChatFailure {
      rethrow;
    } catch (_) {
      throw const ChatFailure('Phản hồi từ máy chủ không hợp lệ.');
    }
  }

  Map<String, dynamic> _unwrapMap(Object? raw) {
    if (raw is Map<String, dynamic>) {
      final inner = raw['data'];
      return inner is Map<String, dynamic> ? inner : raw;
    }
    throw const ChatFailure('Phản hồi từ máy chủ không hợp lệ.');
  }

  List<Map<String, dynamic>> _unwrapList(Object? raw) {
    final list = raw is Map<String, dynamic> ? raw['data'] : raw;
    if (list is List) return list.whereType<Map<String, dynamic>>().toList();
    throw const ChatFailure('Phản hồi từ máy chủ không hợp lệ.');
  }

  String _mapDioError(DioException error) {
    final status = error.response?.statusCode;
    if (status == 429) {
      return 'Bạn đã gửi quá nhiều tin nhắn (tối đa 30 tin/giờ). Hãy nghỉ một chút rồi thử lại nhé.';
    }
    if (status == 401) {
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (status == 404) return notFoundMessage;
    // Stream responses carry no parsed body; errorMessage's generic fallback
    // mentions grading, so only use it when there is a server message.
    if (error.response?.data is Map) {
      return GradingRemoteService.errorMessage(error);
    }
    if (error.type == DioExceptionType.connectionError) {
      return 'Không thể kết nối máy chủ. Kiểm tra mạng và thử lại.';
    }
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout) {
      return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
    }
    return 'Lỗi máy chủ (${status ?? 'mạng'}). Vui lòng thử lại.';
  }
}
