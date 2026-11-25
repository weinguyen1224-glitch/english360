import 'package:flutter/material.dart';

/// Thân trang tạm cho màn chưa làm. Chủ màn thay bằng UI thật, giữ nguyên class Page.
class PlaceholderBody extends StatelessWidget {
  final String title;
  final String owner;
  final String task;

  const PlaceholderBody({
    super.key,
    required this.title,
    required this.owner,
    required this.task,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Center(
        child: Text('$task — $owner\n(chưa làm)', textAlign: TextAlign.center),
      ),
    );
  }
}
