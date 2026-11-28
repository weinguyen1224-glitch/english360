import 'dart:async';

import 'package:flutter/material.dart';

class StaggeredEntrance extends StatefulWidget {
  final Widget child;
  final bool enabled;
  final Duration delay;
  final Duration duration;
  final Offset beginOffset;

  const StaggeredEntrance({
    super.key,
    required this.child,
    required this.enabled,
    required this.delay,
    required this.beginOffset,
    this.duration = const Duration(milliseconds: 360),
  });

  @override
  State<StaggeredEntrance> createState() => _StaggeredEntranceState();
}

class _StaggeredEntranceState extends State<StaggeredEntrance>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: widget.duration,
    value: widget.enabled ? 0 : 1,
  );
  Timer? _delayTimer;

  @override
  void initState() {
    super.initState();
    if (widget.enabled) _startAfterDelay();
  }

  @override
  void didUpdateWidget(covariant StaggeredEntrance oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.enabled == widget.enabled) return;
    _delayTimer?.cancel();
    if (widget.enabled) {
      _controller.value = 0;
      _startAfterDelay();
    } else {
      _controller.value = 1;
    }
  }

  void _startAfterDelay() {
    if (widget.delay == Duration.zero) {
      _controller.forward();
      return;
    }
    _delayTimer = Timer(widget.delay, () {
      if (mounted && widget.enabled) _controller.forward();
    });
  }

  @override
  void dispose() {
    _delayTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final animation = CurvedAnimation(
      parent: _controller,
      curve: Curves.easeOutCubic,
    );
    return FadeTransition(
      opacity: animation,
      child: SlideTransition(
        position: Tween<Offset>(
          begin: widget.beginOffset,
          end: Offset.zero,
        ).animate(animation),
        child: widget.child,
      ),
    );
  }
}
