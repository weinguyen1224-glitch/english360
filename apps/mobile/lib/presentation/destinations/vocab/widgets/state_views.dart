import 'package:flutter/material.dart';

/// Trạng thái lỗi/trống cuộn được (để RefreshIndicator vẫn kéo được).
class MessageView extends StatelessWidget {
  final IconData icon;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;
  final bool isError;

  const MessageView({
    super.key,
    required this.icon,
    required this.message,
    this.actionLabel,
    this.onAction,
    this.isError = false,
  });

  const MessageView.error({
    super.key,
    required this.message,
    required VoidCallback onRetry,
  })  : icon = Icons.cloud_off_outlined,
        actionLabel = 'Thử lại',
        onAction = onRetry,
        isError = true;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 64),
        Icon(icon,
            size: 56,
            color:
                isError ? theme.colorScheme.error : theme.colorScheme.outline),
        const SizedBox(height: 16),
        Text(message,
            textAlign: TextAlign.center, style: theme.textTheme.bodyLarge),
        if (onAction != null) ...[
          const SizedBox(height: 16),
          Center(
            child: FilledButton.icon(
              onPressed: onAction,
              icon: Icon(isError ? Icons.refresh : Icons.arrow_forward),
              label: Text(actionLabel ?? 'Thử lại'),
            ),
          ),
        ],
      ],
    );
  }
}
