const CONNECTION_URL = /postgres(?:ql)?:\/\/[^\s]+@/gi;
// 覆盖常见凭据键名：password / MAIL_PASS / API_KEY / secret / token / AK-SK 等。
// 前缀形如 MAIL_/HW_ 时用可选前缀捕获，脱敏后保留键名、仅替换值。
const ASSIGNMENT_SECRET =
    /((?:[A-Za-z][A-Za-z0-9_]*[_-])?(?:password|passwd|pass|pwd|api[_-]?key|secret|token|access[_-]?key|secret[_-]?key))\s*=\s*[^\s,;]+/gi;

/**
 * 日志脱敏：移除连接串中的凭据与常见密钥赋值，仅用于日志输出。
 */
export function redactSecrets(message: string): string {
    return message
        .replace(CONNECTION_URL, 'postgresql://***@')
        .replace(ASSIGNMENT_SECRET, '$1=***');
}