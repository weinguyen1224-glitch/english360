import 'package:auto_route/auto_route.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/history/history_models.dart';
import 'package:flutter_template/presentation/destinations/history/history_service.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

@RoutePage()
class HistoryPage extends StatefulWidget {
  const HistoryPage({super.key});

  @override
  State<HistoryPage> createState() => _HistoryPageState();
}

class _HistoryPageState extends State<HistoryPage> {
  late final HistoryRemoteService _service = HistoryRemoteService.fromGetIt();

  bool _loading = true;
  String? _error;
  HistoryProgressData? _data;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = _data == null;
      _error = null;
    });
    try {
      final data = await _service.fetchProgress();
      if (!mounted) return;
      setState(() {
        _data = data;
        _loading = false;
      });
    } on HistoryFailure catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Đã xảy ra lỗi không xác định.';
        _loading = false;
      });
    }
  }

  Future<void> _practiceWeak([String? tag]) async {
    if (GetIt.I.isRegistered<SharedPreferences>()) {
      final prefs = GetIt.I<SharedPreferences>();
      await prefs.setString('practice:source', 'weak');
      if (tag != null) {
        await prefs.setString('practice:weak_tag', tag);
      }
    }
    if (!mounted) return;
    await context.router.push(PracticeSetupRoute());
  }

  void _openAttemptResult(AttemptItem item) {
    switch (item.skill) {
      case 'writing':
        context.router.push(WritingResultRoute(attemptId: item.id));
        break;
      case 'speaking':
        context.router.push(SpeakingResultRoute(attemptId: item.id));
        break;
      default:
        context.router.push(ExamResultRoute(attemptId: item.id));
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tiến độ & Lịch sử'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _buildBody(context),
      ),
    );
  }

  Widget _buildBody(BuildContext context) {
    final theme = Theme.of(context);

    if (_loading && _data == null) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null && _data == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 64),
          Icon(Icons.cloud_off_outlined,
              size: 56, color: theme.colorScheme.error),
          const SizedBox(height: 16),
          Text(_error!, textAlign: TextAlign.center),
          const SizedBox(height: 16),
          Center(
            child: FilledButton.icon(
              onPressed: _load,
              icon: const Icon(Icons.refresh),
              label: const Text('Thử lại'),
            ),
          ),
        ],
      );
    }

    final data = _data!;
    if (data.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 64),
          Icon(Icons.insights_outlined,
              size: 64, color: theme.colorScheme.primary),
          const SizedBox(height: 16),
          Text(
            'Chưa có dữ liệu tiến độ',
            textAlign: TextAlign.center,
            style: theme.textTheme.titleLarge,
          ),
          const SizedBox(height: 8),
          Text(
            'Hãy hoàn thành bài thi thử hoặc phiên luyện quiz đầu tiên để xem biểu đồ band điểm và phân tích điểm yếu.',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium,
          ),
          const SizedBox(height: 20),
          Center(
            child: FilledButton.icon(
              onPressed: () => context.router.navigate(const ExamListRoute()),
              icon: const Icon(Icons.school_outlined),
              label: const Text('Làm bài thi thử ngay'),
            ),
          ),
        ],
      );
    }

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      children: [
        if (data.isSampleFallback)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Material(
              color: theme.colorScheme.secondaryContainer,
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                child: Text(
                  'Đang hiển thị dữ liệu mẫu (API thống kê chưa kích hoạt).',
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSecondaryContainer,
                  ),
                ),
              ),
            ),
          ),
        _BandTrendCard(points: data.bandHistory),
        const SizedBox(height: 16),
        _SkillRadarCard(data: data),
        const SizedBox(height: 16),
        _WeaknessCard(
          weakTags: data.weakTags,
          onPracticeNow: _practiceWeak,
        ),
        const SizedBox(height: 16),
        Text('Bài đã làm', style: theme.textTheme.titleMedium),
        const SizedBox(height: 8),
        if (data.attempts.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('Chưa có bài làm nào được ghi nhận.'),
            ),
          )
        else
          ...data.attempts.map(
            (item) => Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                leading: CircleAvatar(
                  child: Icon(_skillIcon(item.skill)),
                ),
                title: Text(item.title,
                    maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: Text(_attemptSubtitle(item)),
                trailing: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      item.band.toStringAsFixed(1),
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: theme.colorScheme.primary,
                      ),
                    ),
                    Text(item.cefr, style: theme.textTheme.labelSmall),
                  ],
                ),
                onTap: () => _openAttemptResult(item),
              ),
            ),
          ),
      ],
    );
  }

  IconData _skillIcon(String skill) {
    switch (skill) {
      case 'listening':
        return Icons.headphones_outlined;
      case 'writing':
        return Icons.edit_note_outlined;
      case 'speaking':
        return Icons.mic_none_outlined;
      default:
        return Icons.menu_book_outlined;
    }
  }

  String _attemptSubtitle(AttemptItem item) {
    final skillLabel = item.skill[0].toUpperCase() + item.skill.substring(1);
    final scorePart = (item.correctCount != null && item.totalCount != null)
        ? ' · ${item.correctCount}/${item.totalCount} câu'
        : '';
    final datePart = item.submittedAt != null
        ? ' · ${item.submittedAt!.day}/${item.submittedAt!.month}/${item.submittedAt!.year}'
        : '';
    return '$skillLabel$scorePart$datePart';
  }
}

class _BandTrendCard extends StatelessWidget {
  final List<BandHistoryPoint> points;
  const _BandTrendCard({required this.points});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final spots = <FlSpot>[
      for (var i = 0; i < points.length; i++)
        FlSpot(i.toDouble(), points[i].band),
    ];

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Biểu đồ band theo thời gian',
                style: theme.textTheme.titleMedium),
            const SizedBox(height: 16),
            SizedBox(
              height: 180,
              child: points.isEmpty
                  ? const Center(child: Text('Chưa đủ dữ liệu biểu đồ.'))
                  : LineChart(
                      LineChartData(
                        minY: 0,
                        maxY: 9,
                        gridData: const FlGridData(show: true),
                        borderData: FlBorderData(show: false),
                        titlesData: FlTitlesData(
                          topTitles: const AxisTitles(
                              sideTitles: SideTitles(showTitles: false)),
                          rightTitles: const AxisTitles(
                              sideTitles: SideTitles(showTitles: false)),
                          leftTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              reservedSize: 28,
                              interval: 3,
                              getTitlesWidget: (v, _) => Text(
                                  v.toInt().toString(),
                                  style: theme.textTheme.labelSmall),
                            ),
                          ),
                          bottomTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              interval: 1,
                              getTitlesWidget: (v, _) {
                                final idx = v.toInt();
                                if (idx < 0 || idx >= points.length) {
                                  return const SizedBox.shrink();
                                }
                                // Tối đa ~5 nhãn để không đè nhau; luôn hiện điểm cuối.
                                final step = (points.length / 5).ceil();
                                if (idx % step != 0 && idx != points.length - 1) {
                                  return const SizedBox.shrink();
                                }
                                final d = points[idx].date;
                                final t = DateTime.tryParse(d)?.toLocal();
                                final short = t != null
                                    ? '${t.day.toString().padLeft(2, '0')}/${t.month.toString().padLeft(2, '0')}'
                                    : (d.length >= 10 ? d.substring(5, 10) : d);
                                return Padding(
                                  padding: const EdgeInsets.only(top: 6),
                                  child: Text(short,
                                      style: theme.textTheme.labelSmall),
                                );
                              },
                            ),
                          ),
                        ),
                        lineBarsData: [
                          LineChartBarData(
                            spots: spots,
                            isCurved: true,
                            barWidth: 3,
                            color: theme.colorScheme.primary,
                            dotData: const FlDotData(show: true),
                            belowBarData: BarAreaData(
                              show: true,
                              color: theme.colorScheme.primary
                                  .withValues(alpha: 0.14),
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SkillRadarCard extends StatelessWidget {
  final HistoryProgressData data;
  const _SkillRadarCard({required this.data});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final primary = theme.colorScheme.primary;
    const titles = ['Reading', 'Listening', 'Writing', 'Speaking'];
    final values = [
      data.reading,
      data.listening,
      data.writing,
      data.speaking,
    ];

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Radar 4 kỹ năng', style: theme.textTheme.titleMedium),
            const SizedBox(height: 12),
            SizedBox(
              height: 220,
              child: RadarChart(
                RadarChartData(
                  radarShape: RadarShape.polygon,
                  tickCount: 3,
                  ticksTextStyle: const TextStyle(fontSize: 10),
                  tickBorderData:
                      BorderSide(color: theme.colorScheme.outlineVariant),
                  gridBorderData:
                      BorderSide(color: theme.colorScheme.outlineVariant),
                  radarBorderData: BorderSide(color: theme.colorScheme.outline),
                  titlePositionPercentageOffset: 0.18,
                  getTitle: (index, _) => RadarChartTitle(
                    text:
                        '${titles[index]}\n${values[index].toStringAsFixed(1)}',
                  ),
                  dataSets: [
                    RadarDataSet(
                      fillColor: primary.withValues(alpha: 0.25),
                      borderColor: primary,
                      borderWidth: 2,
                      entryRadius: 3,
                      dataEntries:
                          values.map((v) => RadarEntry(value: v)).toList(),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _WeaknessCard extends StatelessWidget {
  final List<WeakTagItem> weakTags;
  final void Function(String? tag) onPracticeNow;

  const _WeaknessCard({
    required this.weakTags,
    required this.onPracticeNow,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.track_changes_outlined,
                    color: theme.colorScheme.error),
                const SizedBox(width: 8),
                Text('Điểm yếu cần cải thiện',
                    style: theme.textTheme.titleMedium),
              ],
            ),
            const SizedBox(height: 10),
            if (weakTags.isEmpty)
              const Text('Chưa ghi nhận điểm yếu nổi bật.')
            else
              ...weakTags.map(
                (w) => ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(w.label),
                  subtitle:
                      Text('Độ chính xác: ${(w.accuracy * 100).round()}%'),
                  trailing: OutlinedButton(
                    onPressed: () => onPracticeNow(w.tag),
                    child: const Text('Luyện ngay'),
                  ),
                ),
              ),
            if (weakTags.isNotEmpty) ...[
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: FilledButton.tonalIcon(
                  onPressed: () => onPracticeNow(null),
                  icon: const Icon(Icons.bolt_outlined),
                  label: const Text('Luyện ngay theo điểm yếu'),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
