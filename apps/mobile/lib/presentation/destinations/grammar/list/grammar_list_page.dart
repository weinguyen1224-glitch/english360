import 'dart:async';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/grammar/grammar_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/vocab_service.dart';
import 'package:flutter_template/presentation/destinations/vocab/widgets/state_views.dart';

@RoutePage()
class GrammarListPage extends StatefulWidget {
  const GrammarListPage({super.key});

  @override
  State<GrammarListPage> createState() => _GrammarListPageState();
}

class _GrammarListPageState extends State<GrammarListPage> {
  final _service = GrammarService();
  final _searchCtrl = TextEditingController();
  Timer? _debounce;

  List<GrammarSummary>? _items;
  String? _error;
  bool _loading = true;
  String? _group;

  /// Danh sách nhóm giữ cố định theo lần tải đầu (không đổi khi tìm kiếm).
  List<String> _groups = const [];
  int _requestId = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  void _onQueryChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), _load);
    setState(() {}); // cập nhật nút xóa
  }

  Future<void> _load() async {
    final id = ++_requestId;
    final q = _searchCtrl.text.trim();
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final items = await _service.search(q: q);
      if (!mounted || id != _requestId) return;
      setState(() {
        _items = items;
        if (q.isEmpty || _groups.isEmpty) {
          _groups = {for (final i in items) i.group}.toList();
        }
      });
    } on ApiFailure catch (e) {
      if (mounted && id == _requestId) setState(() => _error = e.message);
    } finally {
      if (mounted && id == _requestId) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Ngữ pháp'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(116),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: SearchBar(
                  controller: _searchCtrl,
                  hintText: 'Tìm cấu trúc (vd: hien tai hoan thanh)',
                  leading: const Icon(Icons.search),
                  elevation: const WidgetStatePropertyAll(0),
                  onChanged: _onQueryChanged,
                  trailing: [
                    if (_searchCtrl.text.isNotEmpty)
                      IconButton(
                        tooltip: 'Xóa',
                        icon: const Icon(Icons.close),
                        onPressed: () {
                          _searchCtrl.clear();
                          _onQueryChanged('');
                        },
                      ),
                  ],
                ),
              ),
              SizedBox(
                height: 48,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  children: [
                    _chip('Tất cả', null),
                    for (final g in _groups) _chip(g, g),
                  ],
                ),
              ),
              SizedBox(
                height: 4,
                child: _loading && _items != null
                    ? const LinearProgressIndicator()
                    : null,
              ),
            ],
          ),
        ),
      ),
      body: RefreshIndicator(onRefresh: _load, child: _body()),
    );
  }

  Widget _chip(String label, String? value) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
        child: FilterChip(
          label: Text(label),
          selected: _group == value,
          onSelected: (_) => setState(() => _group = value),
        ),
      );

  Widget _body() {
    if (_items == null) {
      if (_loading) return const Center(child: CircularProgressIndicator());
      return MessageView.error(
          message: _error ?? 'Đã xảy ra lỗi.', onRetry: _load);
    }
    if (_error != null) {
      return MessageView.error(message: _error!, onRetry: _load);
    }
    final visible =
        _items!.where((i) => _group == null || i.group == _group).toList();
    if (visible.isEmpty) {
      return const MessageView(
        icon: Icons.search_off,
        message: 'Không tìm thấy cấu trúc phù hợp.\nThử từ khóa khác nhé.',
      );
    }

    final grouped = <String, List<GrammarSummary>>{};
    for (final i in visible) {
      grouped.putIfAbsent(i.group, () => []).add(i);
    }
    final theme = Theme.of(context);
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        for (final entry in grouped.entries) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
            child: Text(
              '${entry.key} · ${entry.value.length}',
              style: theme.textTheme.titleSmall?.copyWith(
                color: theme.colorScheme.primary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          for (final item in entry.value)
            ListTile(
              leading: CircleAvatar(
                backgroundColor: theme.colorScheme.secondaryContainer,
                child: Text(
                  item.title.isEmpty ? '?' : item.title[0].toUpperCase(),
                  style:
                      TextStyle(color: theme.colorScheme.onSecondaryContainer),
                ),
              ),
              title: Text(item.title),
              trailing: const Icon(Icons.chevron_right),
              onTap: () =>
                  context.router.push(GrammarDetailRoute(slug: item.slug)),
            ),
        ],
      ],
    );
  }
}
