'use strict';

// Explicit equivalents only. Keep "rail" and "transport" separate so a
// request for both cannot match a railway timetable or road freight alone.
const aliases = [
  ['대기열','큐','queue','queues'], ['cache','caches','캐시','캐싱'], ['release','releases','출시'],
  ['rollout','deploy','deployment','배포'], ['latency','delay','지연','지연시간'],
  ['retry','retries','retrying','retried','재시도','다시시도'],
  ['retention','retain','retains','retaining','retained','archive','archives','archived','archiving','보관','보존'],
  ['rail','railway','railways','railroad','railroads','철도'],
  ['transport','transportation','transporting','transported','transit','freight','shipment','shipments','shipping','운송','수송'],
  ['permissions','permission','권한'], ['rollback','롤백'],
  ['notification','notifications','알림'], ['account','accounts','계정'],
  ['error','errors','오류','에러'], ['database','db','데이터베이스'],
  ['인증','authentication','auth'], ['암호화','encryption'], ['response','응답'],
  ['storage','저장소'], ['logs','log','로그'], ['timeout','시간초과']
];
const canonical = new Map(aliases.flatMap(group => group.map(k => [k, group[0]])));
const skip = new Set('what how was were did do the a we on our is are for show me find about please which 관련 찾아줘 알려줘 어떻게 무엇'.split(' '));

function normalizeToken(token) {
  const base = token.replace(/^([가-힣]{2,}?)(으로|에서|에는|은|는|가|이|을|를|에|의|로)$/u, '$1');
  // Do not strip 함 automatically. 보관함 can mean a locker.
  const verb = token.match(/^(재시도|다시시도|보관|보존|운송|수송)(?:하다|한다|합니다|하기|하기로|한|하는|했다|해|해주세요|해줘)$/u);
  return canonical.get(token) ?? canonical.get(verb?.[1] ?? base) ?? base;
}

function normalize(s) {
  return s.normalize('NFKC').toLowerCase()
    .replace(/(?<![\p{L}\p{N}])다시 +시도/gu, '다시시도')
    // Restrict general English verbs to explicit record-keeping phrases.
    .replace(/(?<![\p{L}\p{N}])(?:keep|kept|keeping|store|stored|storing)(?= +(?:logs?|records?|backups?)(?![\p{L}\p{N}]))/gu, 'retain')
    .replace(/(?<![\p{L}\p{N}])try +again(?![\p{L}\p{N}])/gu, 'retry');
}

function words(normalized) {
  return (normalized.match(/[\p{L}\p{N}]+/gu) || []).map(normalizeToken);
}

// Cargo alone says nothing about the mode of transport. Require a local
// phrase in the same record, even if both nouns appear elsewhere in it.
const mode = '(?:rail|railway|railroad)';
const compass = '(?:north(?:east|west)?|south(?:east|west)?|east|west)(?:bound|wards?)?';
const direction = '(?:' + compass + '|inbound|outbound|inland|upstream|downstream)';
const routes = [
  mode + '(?: +for)? +cargo',
  'cargo(?: +' + direction + ')? +(?:by|via|on|over|using|aboard|onto) +(?:the +)?' + mode,
  '철도(?:로)? +화물(?:을|이|은)?'
];
const railCargo = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:` + routes.join('|') + String.raw`)(?![\p{L}\p{N}])`, 'u'
);

function matcher(query) {
  const needed = words(normalize(query)).filter(w => !skip.has(w));
  if (!needed.length || needed.length > 24) return () => false;
  const asksRailTransport = needed.includes('rail') && needed.includes('transport');
  return text => {
    const normalized = normalize(text);
    const seen = new Set(words(normalized));
    if (asksRailTransport && seen.has('rail') && railCargo.test(normalized)) seen.add('transport');
    return needed.every(w => seen.has(w));
  };
}
module.exports = { matcher };
