import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class ExamResultPage extends StatelessWidget {
  final String attemptId;
  const ExamResultPage({
    super.key,
    @PathParam('attemptId') required this.attemptId,
  });

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Kết quả', owner: 'Đăng', task: 'A4');
  }
}
