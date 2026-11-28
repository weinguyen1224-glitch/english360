import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/grammar/grammar_entry.dart';

@RoutePage()
class GrammarListPage extends StatefulWidget {
  const GrammarListPage({super.key});

  @override
  State<GrammarListPage> createState() => _GrammarListPageState();
}

class _GrammarListPageState extends State<GrammarListPage> {
  List<GrammarEntry> _entries = [];
  String _query = '';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final entries = await loadGrammarFixtures();
      if (mounted) {
        setState(() {
          _entries = entries;
          _loading = false;
          _error = null;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = 'Không tải được dữ liệu ngữ pháp.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _entries.where((entry) =>
        '${entry.title} ${entry.category} ${entry.usage}'
            .toLowerCase()
            .contains(_query.toLowerCase()));
    final groups = <String, List<GrammarEntry>>{};
    for (final entry in filtered) {
      (groups[entry.category] ??= []).add(entry);
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Tra cứu ngữ pháp')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text(_error!),
                  FilledButton(onPressed: _load, child: const Text('Thử lại')),
                ]))
              : Column(children: [
                  Padding(
                    padding: const EdgeInsets.all(16),
                    child: TextField(
                      decoration: const InputDecoration(
                        prefixIcon: Icon(Icons.search),
                        hintText: 'Tìm cấu trúc ngữ pháp',
                        border: OutlineInputBorder(),
                      ),
                      onChanged: (value) => setState(() => _query = value),
                    ),
                  ),
                  Expanded(
                    child: groups.isEmpty
                        ? const Center(
                            child: Text('Không tìm thấy cấu trúc phù hợp.'))
                        : ListView(
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            children: [
                              for (final group in groups.entries) ...[
                                Padding(
                                  padding:
                                      const EdgeInsets.symmetric(vertical: 8),
                                  child: Text(group.key,
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleMedium),
                                ),
                                for (final entry in group.value)
                                  Card(
                                    child: ListTile(
                                      title: Text(entry.title),
                                      subtitle: Text(entry.formula),
                                      trailing: const Icon(Icons.chevron_right),
                                      onTap: () => context.router.push(
                                        GrammarDetailRoute(slug: entry.slug),
                                      ),
                                    ),
                                  ),
                              ],
                            ],
                          ),
                  ),
                ]),
    );
  }
}
