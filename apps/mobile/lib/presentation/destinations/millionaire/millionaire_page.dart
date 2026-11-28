import 'dart:async';

import 'package:auto_route/auto_route.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/services/millionaire/millionaire_service.dart';

const _bgTop = Color(0xFF0B1240);
const _bgBottom = Color(0xFF1B2A7A);
const _tile = Color(0xFF14206B);
const _gold = Color(0xFFFFC107);
const _orange = Color(0xFFFF8F00);
const _green = Color(0xFF2E7D32);
const _red = Color(0xFFC62828);
const _letters = ['A', 'B', 'C', 'D'];

enum _Stage { intro, loading, playing, ended }

@RoutePage()
class MillionairePage extends StatefulWidget {
  const MillionairePage({super.key});

  @override
  State<MillionairePage> createState() => _MillionairePageState();
}

class _MillionairePageState extends State<MillionairePage> {
  final _service = MillionaireService();
  _Stage _stage = _Stage.intro;
  String? _error;

  MillionaireGame? _game;
  Map<String, bool> _lifelines = {};
  Set<int> _removed = {};
  int? _selected;
  bool _locked = false; // đã chốt, đang chờ máy chủ
  AnswerResult? _reveal;
  String? _lifelineBusy;
  MillionaireGame? _final;

  MillionaireQuestion? get _question => _game?.question;
  int get _index => _game?.index ?? 0;
  List<int> get _prizes => _game?.ladder ?? const [];

  /// Index of the correct option once revealed.
  int get _correctOption =>
      _reveal == null ? -1 : _question!.options.indexOf(_reveal!.answer);
  bool get _busy => _locked || _lifelineBusy != null;

  /// Tiền đã chắc chắn có nếu dừng ngay bây giờ.
  int get _bankedPrize => _index > 0 ? _prizes[_index - 1] : 0;

  Future<void> _start() async {
    setState(() {
      _stage = _Stage.loading;
      _error = null;
    });
    try {
      final g = await _service.start();
      if (!mounted) return;
      setState(() {
        _game = g;
        _lifelines = Map.of(g.lifelines);
        _removed = {};
        _selected = null;
        _reveal = null;
        _final = null;
        _locked = false;
        _stage = _Stage.playing;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _stage = _Stage.intro;
          _error = _msg(e);
        });
      }
    }
  }

  String _msg(Object e) =>
      e is MillionaireFailure ? e.message : 'Có lỗi xảy ra, thử lại sau.';

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  Future<void> _choose(int option) async {
    if (_busy || _reveal != null || _removed.contains(option)) return;
    setState(() => _selected = option);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Câu trả lời cuối cùng?'),
        content:
            Text('Bạn chọn ${_letters[option]}: ${_question!.options[option]}'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Suy nghĩ lại')),
          FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Chốt đáp án')),
        ],
      ),
    );
    if (!mounted) return;
    if (ok != true) {
      setState(() => _selected = null);
      return;
    }
    setState(() => _locked = true);
    try {
      // Giữ màu cam ít nhất 1.5s cho hồi hộp như trên TV.
      final results = await Future.wait<Object>([
        _service.answer(_game!.id, _question!.id, _question!.options[option]),
        Future<void>.delayed(const Duration(milliseconds: 1500)).then((_) => 0),
      ]);
      if (!mounted) return;
      setState(() {
        _reveal = results.first as AnswerResult;
        _locked = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _locked = false;
        _selected = null;
      });
      _snack(_msg(e));
    }
  }

  void _continue() {
    final r = _reveal!;
    if (r.game.playing && r.game.question != null) {
      setState(() {
        _game = r.game;
        _lifelines = Map.of(r.game.lifelines);
        _removed = {};
        _selected = null;
        _reveal = null;
      });
    } else {
      setState(() {
        _final = r.game;
        _stage = _Stage.ended;
      });
    }
  }

  Future<void> _walkAway() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Dừng cuộc chơi?'),
        content: Text('Bạn sẽ ra về với ${formatVnd(_bankedPrize)}.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Chơi tiếp')),
          FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Dừng lại')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _locked = true);
    try {
      final g = await _service.walkAway(_game!.id);
      if (!mounted) return;
      setState(() {
        _locked = false;
        _final = g;
        _stage = _Stage.ended;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _locked = false);
      _snack(_msg(e));
    }
  }

  Future<void> _useLifeline(String type) async {
    if (_busy || _reveal != null || _lifelines[type] != true) return;
    setState(() => _lifelineBusy = type);
    try {
      final r = await _service.lifeline(_game!.id, type);
      if (!mounted) return;
      setState(() {
        _lifelines[type] = false;
        _lifelineBusy = null;
        final opts = _question!.options;
        if (r.remove.isNotEmpty) {
          _removed = {
            for (var i = 0; i < opts.length; i++)
              if (r.remove.contains(opts[i])) i
          };
        }
      });
      if (type == 'audience' && r.percents.isNotEmpty) {
        final opts = _question!.options;
        await showDialog<void>(
          context: context,
          builder: (_) => _AudienceDialog(
              percents: [for (final o in opts) r.percents[o] ?? 0],
              removed: _removed),
        );
      } else if (type == 'ai' && r.hint != null) {
        await showDialog<void>(
          context: context,
          barrierDismissible: false,
          builder: (_) => _HintDialog(hint: r.hint!),
        );
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _lifelineBusy = null);
      _snack(_msg(e));
    }
  }

  Future<bool> _confirmQuit() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Thoát trò chơi?'),
        content: const Text('Lượt chơi hiện tại sẽ bị bỏ dở.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Ở lại')),
          FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Thoát')),
        ],
      ),
    );
    return ok == true;
  }

  @override
  Widget build(BuildContext context) {
    final playing = _stage == _Stage.playing;
    return PopScope(
      canPop: !playing,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        if (await _confirmQuit() && context.mounted) {
          Navigator.of(context).pop();
        }
      },
      child: Theme(
        data: ThemeData(
          useMaterial3: true,
          brightness: Brightness.dark,
          colorSchemeSeed: _bgBottom,
        ),
        child: Builder(
          builder: (context) => Scaffold(
            backgroundColor: _bgTop,
            appBar: AppBar(
              backgroundColor: Colors.transparent,
              title: const Text('Ai là triệu phú'),
              actions: [
                if (playing && MediaQuery.sizeOf(context).width < 720)
                  IconButton(
                    tooltip: 'Bảng tiền thưởng',
                    icon: const Icon(Icons.format_list_numbered),
                    onPressed: () => _showLadderSheet(context),
                  ),
              ],
            ),
            body: DecoratedBox(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [_bgTop, _bgBottom],
                ),
              ),
              child: SafeArea(
                top: false,
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 300),
                  child: switch (_stage) {
                    _Stage.intro => _buildIntro(context),
                    _Stage.loading => const Center(
                        key: ValueKey('loading'),
                        child: CircularProgressIndicator(color: _gold)),
                    _Stage.playing => _buildGame(context),
                    _Stage.ended => _buildEnd(context),
                  },
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildIntro(BuildContext context) {
    final t = Theme.of(context).textTheme;
    Widget rule(IconData i, String s) => ListTile(
          leading: Icon(i, color: _gold),
          title: Text(s),
          dense: true,
        );
    return Center(
      key: const ValueKey('intro'),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: Column(children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: _gold, width: 3),
                gradient: const RadialGradient(colors: [_bgBottom, _bgTop]),
              ),
              child: const Icon(Icons.emoji_events, size: 72, color: _gold),
            ),
            const SizedBox(height: 16),
            Text('Ai là triệu phú',
                style: t.headlineMedium
                    ?.copyWith(color: _gold, fontWeight: FontWeight.w800)),
            Text('Phiên bản tiếng Anh',
                style: t.titleSmall?.copyWith(color: Colors.white70)),
            const SizedBox(height: 16),
            Card(
              color: _tile,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Column(children: [
                  rule(Icons.stairs_outlined,
                      '15 câu hỏi khó dần về ngôn ngữ và văn hoá Anh/Mỹ.'),
                  rule(Icons.shield_outlined,
                      'Mốc an toàn ở câu 5 và câu 10: trả lời sai vẫn giữ tiền mốc gần nhất.'),
                  rule(Icons.support_outlined,
                      '3 quyền trợ giúp, mỗi quyền dùng 1 lần: 50:50, hỏi khán giả, gợi ý AI (20 giây).'),
                  rule(Icons.directions_walk,
                      'Có thể dừng bất cứ lúc nào để mang về số tiền đã có.'),
                ]),
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Color(0xFFFF8A80))),
            ],
            const SizedBox(height: 24),
            FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: _gold,
                foregroundColor: Colors.black,
                minimumSize: const Size(220, 52),
                textStyle:
                    const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
              ),
              onPressed: _start,
              icon: const Icon(Icons.play_arrow),
              label: Text(_error == null ? 'Bắt đầu' : 'Thử lại'),
            ),
          ]),
        ),
      ),
    );
  }

  Widget _buildGame(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 720;
    final main = _buildQuestionArea(context, wide);
    if (!wide) return KeyedSubtree(key: const ValueKey('game'), child: main);
    return Row(
      key: const ValueKey('game'),
      children: [
        Expanded(child: main),
        SizedBox(
          width: 260,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(0, 8, 16, 16),
            child: _PrizeLadder(
              prizes: _prizes,
              safeHavens: _game!.safeIndexes,
              current: _index,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildQuestionArea(BuildContext context, bool wide) {
    final t = Theme.of(context).textTheme;
    final q = _question!;
    final r = _reveal;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        Row(children: [
          _LifelineButton(
            label: '50:50',
            icon: Icons.filter_2,
            available: _lifelines['fifty'] == true,
            busy: _lifelineBusy == 'fifty',
            onTap: () => _useLifeline('fifty'),
          ),
          const SizedBox(width: 8),
          _LifelineButton(
            label: 'Khán giả',
            icon: Icons.groups,
            available: _lifelines['audience'] == true,
            busy: _lifelineBusy == 'audience',
            onTap: () => _useLifeline('audience'),
          ),
          const SizedBox(width: 8),
          _LifelineButton(
            label: 'Gợi ý AI',
            icon: Icons.auto_awesome,
            available: _lifelines['ai'] == true,
            busy: _lifelineBusy == 'ai',
            onTap: () => _useLifeline('ai'),
          ),
        ]),
        const SizedBox(height: 16),
        if (!wide)
          Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: () => _showLadderSheet(context),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(children: [
                  Text('Câu ${_index + 1}/${_prizes.length}',
                      style: t.titleMedium?.copyWith(color: Colors.white70)),
                  const Spacer(),
                  const Icon(Icons.monetization_on, color: _gold, size: 20),
                  const SizedBox(width: 4),
                  Text(formatVnd(_prizes[_index]),
                      style: t.titleMedium?.copyWith(
                          color: _gold, fontWeight: FontWeight.w700)),
                  const Icon(Icons.expand_more, color: Colors.white54),
                ]),
              ),
            ),
          )
        else
          Text('Câu ${_index + 1} · ${formatVnd(_prizes[_index])}',
              style: t.titleMedium?.copyWith(color: _gold)),
        const SizedBox(height: 8),
        AnimatedSwitcher(
          duration: const Duration(milliseconds: 350),
          child: Container(
            key: ValueKey(q.id),
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: _tile,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: _gold.withValues(alpha: .7), width: 2),
              boxShadow: [
                BoxShadow(
                    color: Colors.blueAccent.withValues(alpha: .25),
                    blurRadius: 16),
              ],
            ),
            child: Text(q.prompt,
                textAlign: TextAlign.center,
                style:
                    t.titleLarge?.copyWith(color: Colors.white, height: 1.4)),
          ),
        ),
        const SizedBox(height: 16),
        LayoutBuilder(builder: (context, c) {
          final cols = c.maxWidth >= 560 ? 2 : 1;
          final w = (c.maxWidth - (cols - 1) * 12) / cols;
          return Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              for (var i = 0; i < 4; i++)
                SizedBox(
                  width: w,
                  child: _AnswerTile(
                    letter: _letters[i],
                    text: i < q.options.length ? q.options[i] : '',
                    state: _tileState(i),
                    onTap: () => _choose(i),
                  ),
                ),
            ],
          );
        }),
        const SizedBox(height: 16),
        if (r != null) ...[
          Card(
            color: r.correct
                ? _green.withValues(alpha: .25)
                : _red.withValues(alpha: .25),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                r.correct
                    ? 'Chính xác!'
                    : 'Sai rồi! Đáp án đúng: '
                        '${_correctOption >= 0 ? '${_letters[_correctOption]}. ' : ''}${r.answer}',
                style: t.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            style: FilledButton.styleFrom(
                backgroundColor: _gold,
                foregroundColor: Colors.black,
                minimumSize: const Size.fromHeight(48)),
            onPressed: _continue,
            icon: Icon(
                r.game.playing ? Icons.arrow_forward : Icons.flag_outlined),
            label: Text(r.game.playing ? 'Câu tiếp theo' : 'Xem kết quả'),
          ),
        ] else
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
                foregroundColor: Colors.white70,
                minimumSize: const Size.fromHeight(48)),
            onPressed: _busy ? null : _walkAway,
            icon: const Icon(Icons.directions_walk),
            label: Text('Dừng cuộc chơi (${formatVnd(_bankedPrize)})'),
          ),
      ],
    );
  }

  _TileState _tileState(int i) {
    final r = _reveal;
    if (r != null) {
      if (i == _correctOption) return _TileState.correct;
      if (i == _selected && !r.correct) return _TileState.wrong;
      return _removed.contains(i) ? _TileState.removed : _TileState.idle;
    }
    if (_removed.contains(i)) return _TileState.removed;
    if (i == _selected) return _TileState.selected;
    return _TileState.idle;
  }

  void _showLadderSheet(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: _bgTop,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (_) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        child: _PrizeLadder(
          prizes: _prizes,
          safeHavens: _game!.safeIndexes,
          current: _index,
          shrinkWrap: true,
        ),
      ),
    );
  }

  Widget _buildEnd(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final r = _final!;
    final (icon, title, sub) = switch (r.status) {
      'won' => (
          Icons.emoji_events,
          'Chúc mừng triệu phú!',
          'Bạn đã trả lời đúng tất cả các câu.'
        ),
      'walked' => (
          Icons.directions_walk,
          'Bạn đã dừng cuộc chơi',
          'Quyết định khôn ngoan!'
        ),
      _ => (
          Icons.sentiment_dissatisfied,
          'Rất tiếc!',
          'Bạn dừng bước ở câu ${_index + 1}.'
        ),
    };
    return Center(
      key: const ValueKey('end'),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(children: [
          TweenAnimationBuilder<double>(
            tween: Tween(begin: .4, end: 1),
            duration: const Duration(milliseconds: 600),
            curve: Curves.elasticOut,
            builder: (_, s, child) => Transform.scale(scale: s, child: child),
            child: Icon(icon, size: 96, color: _gold),
          ),
          const SizedBox(height: 16),
          Text(title,
              textAlign: TextAlign.center,
              style: t.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text(sub, style: t.bodyLarge?.copyWith(color: Colors.white70)),
          const SizedBox(height: 24),
          Text('Tiền thưởng', style: t.titleMedium),
          TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: r.prize.toDouble()),
            duration: const Duration(milliseconds: 1200),
            curve: Curves.easeOutCubic,
            builder: (_, v, __) => Text(formatVnd(v.round()),
                style: t.displaySmall
                    ?.copyWith(color: _gold, fontWeight: FontWeight.w800)),
          ),
          const SizedBox(height: 32),
          FilledButton.icon(
            style: FilledButton.styleFrom(
                backgroundColor: _gold,
                foregroundColor: Colors.black,
                minimumSize: const Size(220, 52)),
            onPressed: _start,
            icon: const Icon(Icons.replay),
            label: const Text('Chơi lại'),
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: () => context.router.maybePop(),
            child: const Text('Về trang trước'),
          ),
        ]),
      ),
    );
  }
}

enum _TileState { idle, selected, correct, wrong, removed }

class _AnswerTile extends StatelessWidget {
  final String letter;
  final String text;
  final _TileState state;
  final VoidCallback onTap;

  const _AnswerTile({
    required this.letter,
    required this.text,
    required this.state,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final removed = state == _TileState.removed;
    final (bg, border) = switch (state) {
      _TileState.selected => (_orange, _orange),
      _TileState.correct => (_green, Colors.greenAccent),
      _TileState.wrong => (_red, Colors.redAccent),
      _TileState.removed => (_tile.withValues(alpha: .4), Colors.white12),
      _TileState.idle => (_tile, _gold.withValues(alpha: .6)),
    };
    final label = removed ? '' : text;
    return Semantics(
      button: !removed,
      label: 'Đáp án $letter: $label',
      excludeSemantics: true,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 400),
        curve: Curves.easeOut,
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(32),
          border: Border.all(color: border, width: 2),
          boxShadow: state == _TileState.idle || removed
              ? null
              : [
                  BoxShadow(color: border.withValues(alpha: .5), blurRadius: 14)
                ],
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(32),
            onTap: removed ? null : onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
              child: Row(children: [
                Text('$letter:',
                    style: TextStyle(
                        color: removed
                            ? Colors.white24
                            : state == _TileState.idle
                                ? _gold
                                : Colors.white,
                        fontWeight: FontWeight.w800,
                        fontSize: 16)),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(label,
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w500)),
                ),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

class _LifelineButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool available;
  final bool busy;
  final VoidCallback onTap;

  const _LifelineButton({
    required this.label,
    required this.icon,
    required this.available,
    required this.busy,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Tooltip(
        message: available ? label : '$label (đã dùng)',
        child: OutlinedButton(
          style: OutlinedButton.styleFrom(
            foregroundColor: _gold,
            side: BorderSide(color: available ? _gold : Colors.white24),
            padding: const EdgeInsets.symmetric(vertical: 10),
            shape: const StadiumBorder(),
          ),
          onPressed: available && !busy ? onTap : null,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            busy
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Icon(available ? icon : Icons.block, size: 22),
            const SizedBox(height: 2),
            Text(label,
                style: const TextStyle(fontSize: 12),
                overflow: TextOverflow.ellipsis),
          ]),
        ),
      ),
    );
  }
}

class _PrizeLadder extends StatelessWidget {
  final List<int> prizes;
  final List<int> safeHavens;
  final int current;
  final bool shrinkWrap;

  const _PrizeLadder({
    required this.prizes,
    required this.safeHavens,
    required this.current,
    this.shrinkWrap = false,
  });

  @override
  Widget build(BuildContext context) {
    final rows = [
      for (var i = prizes.length - 1; i >= 0; i--)
        Builder(builder: (context) {
          final isCurrent = i == current;
          final safe = safeHavens.contains(i);
          final passed = i < current;
          return Container(
            margin: const EdgeInsets.symmetric(vertical: 2),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: isCurrent ? _orange : Colors.transparent,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(children: [
              SizedBox(
                width: 28,
                child: Text('${i + 1}',
                    style: TextStyle(
                        color: isCurrent ? Colors.black : _gold,
                        fontWeight: FontWeight.w700)),
              ),
              Icon(
                passed ? Icons.check : (safe ? Icons.shield : null),
                size: 14,
                color:
                    isCurrent ? Colors.black : (safe ? _gold : Colors.white54),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  formatVnd(prizes[i]),
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    color: isCurrent
                        ? Colors.black
                        : safe
                            ? Colors.white
                            : Colors.white70,
                    fontWeight:
                        safe || isCurrent ? FontWeight.w800 : FontWeight.w500,
                  ),
                ),
              ),
            ]),
          );
        }),
    ];
    return Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: .25),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: _gold.withValues(alpha: .4)),
      ),
      child: ListView(
        shrinkWrap: shrinkWrap,
        children: [
          const Padding(
            padding: EdgeInsets.all(8),
            child: Row(children: [
              Icon(Icons.shield, size: 14, color: _gold),
              SizedBox(width: 6),
              Text('Mốc an toàn',
                  style: TextStyle(color: Colors.white70, fontSize: 12)),
            ]),
          ),
          ...rows,
        ],
      ),
    );
  }
}

class _AudienceDialog extends StatelessWidget {
  final List<int> percents;
  final Set<int> removed;

  const _AudienceDialog({required this.percents, required this.removed});

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: _bgTop,
      title: const Text('Ý kiến khán giả'),
      content: SizedBox(
        width: 320,
        height: 240,
        child: BarChart(
          BarChartData(
            maxY: 100,
            alignment: BarChartAlignment.spaceAround,
            gridData: const FlGridData(show: false),
            borderData: FlBorderData(show: false),
            barTouchData: BarTouchData(
              enabled: false,
              touchTooltipData: BarTouchTooltipData(
                getTooltipColor: (_) => Colors.transparent,
                tooltipPadding: EdgeInsets.zero,
                tooltipMargin: 4,
                getTooltipItem: (group, _, rod, __) => BarTooltipItem(
                  '${rod.toY.round()}%',
                  const TextStyle(color: _gold, fontWeight: FontWeight.w700),
                ),
              ),
            ),
            titlesData: FlTitlesData(
              leftTitles:
                  const AxisTitles(sideTitles: SideTitles(showTitles: false)),
              rightTitles:
                  const AxisTitles(sideTitles: SideTitles(showTitles: false)),
              topTitles:
                  const AxisTitles(sideTitles: SideTitles(showTitles: false)),
              bottomTitles: AxisTitles(
                sideTitles: SideTitles(
                  showTitles: true,
                  getTitlesWidget: (v, _) => Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(_letters[v.toInt()],
                        style: const TextStyle(
                            color: _gold, fontWeight: FontWeight.w700)),
                  ),
                ),
              ),
            ),
            barGroups: [
              for (var i = 0; i < 4; i++)
                BarChartGroupData(
                  x: i,
                  showingTooltipIndicators: removed.contains(i) ? [] : [0],
                  barRods: [
                    BarChartRodData(
                      toY: percents[i].toDouble(),
                      width: 32,
                      color: removed.contains(i) ? Colors.white24 : _gold,
                      borderRadius:
                          const BorderRadius.vertical(top: Radius.circular(6)),
                      backDrawRodData: BackgroundBarChartRodData(
                          show: true, toY: 100, color: Colors.white10),
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context), child: const Text('Đóng')),
      ],
    );
  }
}

/// Gợi ý AI chỉ hiện 20 giây rồi tự đóng.
class _HintDialog extends StatefulWidget {
  final String hint;
  const _HintDialog({required this.hint});

  @override
  State<_HintDialog> createState() => _HintDialogState();
}

class _HintDialogState extends State<_HintDialog> {
  static const _total = 20;
  int _left = _total;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_left <= 1) {
        _timer?.cancel();
        Navigator.of(context).pop();
      } else {
        setState(() => _left--);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: _bgTop,
      icon: const Icon(Icons.auto_awesome, color: _gold),
      title: const Text('Gợi ý từ AI'),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        Text(widget.hint, textAlign: TextAlign.center),
        const SizedBox(height: 16),
        ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: LinearProgressIndicator(
            value: _left / _total,
            minHeight: 6,
            color: _gold,
            backgroundColor: Colors.white12,
          ),
        ),
        const SizedBox(height: 6),
        Semantics(
          liveRegion: true,
          child: Text('Còn $_left giây',
              style: const TextStyle(color: Colors.white70)),
        ),
      ]),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Đã hiểu')),
      ],
    );
  }
}
