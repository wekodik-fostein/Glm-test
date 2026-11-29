// ============ ChessAssist engine v3 ============
// Совместимость: браузер / Web Worker (UCI через postMessage) и Node (module.exports)
const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const WHITE = 1, BLACK = -1, OFF = 99;
const F_CAP = 1, F_EP = 2, F_CASTLE = 4, F_DPP = 8;
const INF = 32000, MATE = 31000, MATE_IN_MAX = MATE - 200, MAX_PLY = 96, STACK = 2048;

const KN = [-21, -19, -12, -8, 8, 12, 19, 21];
const BI = [-11, -9, 9, 11];
const RO = [-10, -1, 1, 10];
const QU = [-11, -10, -9, -1, 1, 9, 10, 11];
const DIRS = [null, null, KN, BI, RO, QU, QU];

const SQ120 = new Int32Array(64), SQ64 = new Int8Array(120).fill(-1);
for (let i = 0; i < 64; i++) { const s = 21 + (i >> 3) * 10 + (i & 7); SQ120[i] = s; SQ64[s] = i; }

// ---------- Таблицы PeSTO (a8 = 0 ... h1 = 63), мидгейм и эндшпиль ----------
const parse = s => s.trim().split(/\s+/).map(Number);
const MG_VAL = [0, 82, 337, 365, 477, 1025, 0], EG_VAL = [0, 94, 281, 297, 512, 936, 0];
const SEE_VAL = [0, 100, 320, 330, 500, 950, 20000];
const MG_T = [null,
parse(`0 0 0 0 0 0 0 0  98 134 61 95 68 126 34 -11  -6 7 26 31 65 56 25 -20  -14 13 6 21 23 12 17 -23
-27 -2 -5 12 17 6 10 -25  -26 -4 -4 -10 3 3 33 -12  -35 -1 -20 -23 -15 24 38 -22  0 0 0 0 0 0 0 0`),
parse(`-167 -89 -34 -49 61 -97 -15 -107  -73 -41 72 36 23 62 7 -17  -47 60 37 65 84 129 73 44  -9 17 19 53 37 69 18 22
-13 4 16 13 28 19 21 -8  -23 -9 12 10 19 17 25 -16  -29 -53 -12 -3 -1 18 -14 -19  -105 -21 -58 -33 -17 -28 -19 -23`),
parse(`-29 4 -82 -37 -25 -42 7 -8  -26 16 -18 -13 30 59 18 -47  -16 37 43 40 35 50 37 -2  -4 5 19 50 37 37 7 -2
-6 13 13 26 34 12 10 4  0 15 15 15 14 27 18 10  4 15 16 0 7 21 33 1  -33 -3 -14 -21 -13 -12 -39 -21`),
parse(`32 42 32 51 63 9 31 43  27 32 58 62 80 67 26 44  -5 19 26 36 17 45 61 16  -24 -11 7 26 24 35 -8 -20
-36 -26 -12 -1 9 -7 6 -23  -45 -25 -16 -17 3 0 -5 -33  -44 -16 -20 -9 -1 11 -6 -71  -19 -13 1 17 16 7 -37 -26`),
parse(`-28 0 29 12 59 44 43 45  -24 -39 -5 1 -16 57 28 54  -13 -17 7 8 29 56 47 57  -27 -27 -16 -16 -1 17 -2 1
-9 -26 -9 -10 -2 -4 3 -3  -14 2 -11 -2 -5 2 14 5  -35 -8 11 2 8 15 -3 1  -1 -18 -9 10 -15 -25 -31 -50`),
parse(`-65 23 16 -15 -56 -34 2 13  29 -1 -20 -7 -8 -4 -38 -29  -9 24 2 -16 -20 6 22 -22  -17 -20 -12 -27 -30 -25 -14 -36
-49 -1 -27 -39 -46 -44 -33 -51  -14 -14 -22 -46 -44 -30 -15 -27  1 7 -8 -64 -43 -16 9 8  -15 36 12 -54 8 -28 24 14`)];
const EG_T = [null,
parse(`0 0 0 0 0 0 0 0  178 173 158 134 147 132 165 187  94 100 85 67 56 53 82 84  32 24 13 5 -2 4 17 17
13 9 -3 -7 -7 -8 3 -1  4 7 -6 1 0 -5 -1 -8  13 8 8 10 13 0 2 -7  0 0 0 0 0 0 0 0`),
parse(`-58 -38 -13 -28 -31 -27 -63 -99  -25 -8 -25 -2 -9 -25 -24 -52  -24 -20 10 9 -1 -9 -19 -41  -17 3 22 22 22 11 8 -18
-18 -6 16 25 16 17 4 -18  -23 -3 -1 15 10 -3 -20 -22  -42 -20 -10 -5 -2 -20 -23 -44  -29 -51 -23 -15 -22 -18 -50 -64`),
parse(`-14 -21 -11 -8 -7 -9 -17 -24  -8 -4 7 -12 -3 -13 -4 -14  2 -8 0 -1 -2 6 0 4  -3 9 12 9 14 10 3 2
-6 3 13 19 7 10 -3 -9  -12 -3 8 10 13 3 -7 -15  -14 -18 -7 -1 4 -9 -15 -27  -23 -9 -23 -5 -9 -16 -5 -17`),
parse(`13 10 18 15 12 12 8 5  11 13 13 11 -3 3 8 3  7 7 7 5 4 -3 -5 -3  4 3 13 1 2 1 -1 2
3 5 8 4 -5 -6 -8 -11  -4 0 -5 -1 -7 -12 -8 -16  -6 -6 0 2 -9 -9 -11 -3  -9 2 3 -1 -5 -13 4 -20`),
parse(`-9 22 22 27 27 19 10 20  -17 20 32 41 58 25 30 0  -20 6 9 49 47 35 19 9  3 22 24 45 57 40 57 36
-18 28 19 47 31 34 39 23  -16 -27 15 6 9 17 10 5  -22 -23 -30 -16 -16 -23 -36 -32  -33 -28 -22 -43 -5 -32 -20 -41`),
parse(`-74 -35 -18 -18 -11 15 4 -17  -12 17 14 17 17 38 23 11  10 17 23 15 20 45 44 13  -8 22 24 27 26 33 26 3
-18 -4 21 24 27 23 9 -11  -19 -3 11 21 23 16 7 -9  -27 -11 4 13 14 4 -5 -17  -53 -34 -21 -11 -28 -14 -24 -43`)];

const pidx = p => p + 6;                       // -6..6 -> 0..12
const PMG = new Int32Array(13 * 120), PEG = new Int32Array(13 * 120);
for (let pt = 1; pt <= 6; pt++) for (let i = 0; i < 64; i++) {
  const s = SQ120[i];
  PMG[pidx(pt) * 120 + s] = MG_VAL[pt] + MG_T[pt][i];
  PEG[pidx(pt) * 120 + s] = EG_VAL[pt] + EG_T[pt][i];
  PMG[pidx(-pt) * 120 + s] = -(MG_VAL[pt] + MG_T[pt][i ^ 56]);
  PEG[pidx(-pt) * 120 + s] = -(EG_VAL[pt] + EG_T[pt][i ^ 56]);
}
const PHASE = [0, 0, 1, 1, 2, 4, 0];

// ---------- Zobrist ----------
let seed = 0xC0FFEE;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const table = n => Int32Array.from({ length: n }, rnd);
const ZH = table(13 * 120), ZL = table(13 * 120), ZCH = table(16), ZCL = table(16);
const ZEH = table(120), ZEL = table(120), ZTH = rnd(), ZTL = rnd();

// ---------- Ходы ----------
const pack = (f, t, p, fl) => f | (t << 7) | (p << 14) | (fl << 18);
const mfrom = m => m & 0x7F, mto = m => (m >> 7) & 0x7F;
const mpromo = m => (m >> 14) & 0xF, mflags = m => (m >> 18) & 0xF;

const CASTLE_MASK = new Uint8Array(120).fill(15);
CASTLE_MASK[95] = 12; CASTLE_MASK[98] = 14; CASTLE_MASK[91] = 13;
CASTLE_MASK[25] = 3; CASTLE_MASK[28] = 11; CASTLE_MASK[21] = 7;

class Position {
  constructor() {
    this.board = new Int8Array(120).fill(OFF);
    for (let i = 0; i < 64; i++) this.board[SQ120[i]] = 0;
    this.turn = WHITE; this.castling = 15; this.ep = 0; this.halfmove = 0; this.fullmove = 1;
    this.kingSq = [0, 0, 0];
    this.zh = 0; this.zl = 0; this.mg = 0; this.eg = 0; this.phase = 0;
    this.ply = 0;
    this.sCastle = new Int32Array(STACK); this.sEp = new Int32Array(STACK);
    this.sHalf = new Int32Array(STACK); this.sCap = new Int32Array(STACK);
    this.sZh = new Int32Array(STACK); this.sZl = new Int32Array(STACK);
  }
  static start() { return fromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"); }
  add(p, s) {
    const i = pidx(p) * 120 + s;
    this.board[s] = p; this.zh ^= ZH[i]; this.zl ^= ZL[i];
    this.mg += PMG[i]; this.eg += PEG[i]; this.phase += PHASE[p < 0 ? -p : p];
  }
  remove(s) {
    const p = this.board[s], i = pidx(p) * 120 + s;
    this.board[s] = 0; this.zh ^= ZH[i]; this.zl ^= ZL[i];
    this.mg -= PMG[i]; this.eg -= PEG[i]; this.phase -= PHASE[p < 0 ? -p : p];
  }
  // сдвигает окно истории, чтобы длинные партии не переполняли стек
  trim() {
    if (this.ply < STACK - 256) return;
    const keep = 200, from = this.ply - keep;
    for (const a of [this.sCastle, this.sEp, this.sHalf, this.sCap, this.sZh, this.sZl]) a.copyWithin(0, from, this.ply);
    this.ply = keep;
  }
}

function isAttacked(pos, sq, by) {
  const b = pos.board;
  if (by === WHITE) { if (b[sq + 9] === PAWN || b[sq + 11] === PAWN) return true; }
  else if (b[sq - 9] === -PAWN || b[sq - 11] === -PAWN) return true;
  const n = KNIGHT * by, k = KING * by, bi = BISHOP * by, r = ROOK * by, q = QUEEN * by;
  for (let i = 0; i < 8; i++) { if (b[sq + KN[i]] === n || b[sq + QU[i]] === k) return true; }
  for (let i = 0; i < 4; i++) {
    let d = BI[i], s = sq + d;
    while (b[s] === 0) s += d;
    if (b[s] === bi || b[s] === q) return true;
    d = RO[i]; s = sq + d;
    while (b[s] === 0) s += d;
    if (b[s] === r || b[s] === q) return true;
  }
  return false;
}
const isInCheck = (pos, side) => isAttacked(pos, pos.kingSq[side + 1], -side);

// ---------- Генерация псевдолегальных ходов в массив out с позиции n ----------
function generate(pos, out, capOnly) {
  const b = pos.board, us = pos.turn;
  let n = 0;
  for (let i = 0; i < 64; i++) {
    const s = SQ120[i], p = b[s];
    if (p * us <= 0) continue;
    const pt = p * us;
    if (pt === PAWN) {
      const fwd = -10 * us, to = s + fwd;
      const promo = us === WHITE ? s < 39 : s > 80;
      if (b[to] === 0) {
        if (promo) { out[n++] = pack(s, to, QUEEN, 0); if (!capOnly) for (let q = ROOK; q >= KNIGHT; q--) out[n++] = pack(s, to, q, 0); }
        else if (!capOnly) {
          out[n++] = pack(s, to, 0, 0);
          if ((us === WHITE ? s > 80 : s < 39) && b[to + fwd] === 0) out[n++] = pack(s, to + fwd, 0, F_DPP);
        }
      }
      for (let d = -1; d <= 1; d += 2) {
        const c = to + d, t = b[c];
        if (t !== OFF && t * us < 0) {
          if (promo) for (let q = QUEEN; q >= KNIGHT; q--) out[n++] = pack(s, c, q, F_CAP);
          else out[n++] = pack(s, c, 0, F_CAP);
        } else if (c === pos.ep && pos.ep) out[n++] = pack(s, c, 0, F_CAP | F_EP);
      }
      continue;
    }
    const dirs = DIRS[pt], slide = pt >= BISHOP && pt <= QUEEN;
    for (let j = 0; j < dirs.length; j++) {
      const d = dirs[j];
      let to = s + d;
      for (;;) {
        const t = b[to];
        if (t === 0) { if (!capOnly) out[n++] = pack(s, to, 0, 0); }
        else { if (t !== OFF && t * us < 0) out[n++] = pack(s, to, 0, F_CAP); break; }
        if (!slide) break;
        to += d;
      }
    }
    if (pt === KING && !capOnly) {
      const home = us === WHITE ? 95 : 25, bits = us === WHITE ? pos.castling : pos.castling >> 2;
      if (s === home && (bits & 3) && !isAttacked(pos, home, -us)) {
        if ((bits & 1) && b[home + 3] === ROOK * us && !b[home + 1] && !b[home + 2] && !isAttacked(pos, home + 1, -us))
          out[n++] = pack(home, home + 2, 0, F_CASTLE);
        if ((bits & 2) && b[home - 4] === ROOK * us && !b[home - 1] && !b[home - 2] && !b[home - 3] && !isAttacked(pos, home - 1, -us))
          out[n++] = pack(home, home - 2, 0, F_CASTLE);
      }
    }
  }
  return n;
}

// Делает ход; если он оставляет короля под шахом, откатывает и возвращает false
function makeMove(pos, m) {
  const f = mfrom(m), t = mto(m), pr = mpromo(m), fl = mflags(m);
  const b = pos.board, us = pos.turn, piece = b[f], cap = b[t], h = pos.ply++;
  pos.sCastle[h] = pos.castling; pos.sEp[h] = pos.ep; pos.sHalf[h] = pos.halfmove;
  pos.sCap[h] = cap; pos.sZh[h] = pos.zh; pos.sZl[h] = pos.zl;
  if (pos.ep) { pos.zh ^= ZEH[pos.ep]; pos.zl ^= ZEL[pos.ep]; pos.ep = 0; }
  pos.halfmove = (piece === PAWN * us || cap) ? 0 : pos.halfmove + 1;
  if (fl & F_EP) pos.remove(t + 10 * us);
  if (cap) pos.remove(t);
  pos.remove(f);
  pos.add(pr ? pr * us : piece, t);
  if (piece === KING * us) pos.kingSq[us + 1] = t;
  if (fl & F_CASTLE) {
    const rf = t > f ? f + 3 : f - 4, rt = t > f ? f + 1 : f - 1;
    pos.remove(rf); pos.add(ROOK * us, rt);
  }
  const c = pos.castling & CASTLE_MASK[f] & CASTLE_MASK[t];
  if (c !== pos.castling) {
    pos.zh ^= ZCH[pos.castling] ^ ZCH[c]; pos.zl ^= ZCL[pos.castling] ^ ZCL[c];
    pos.castling = c;
  }
  if (fl & F_DPP) {
    // en passant в хеше только если взятие возможно: иначе ломается поиск повторений
    if (b[t - 1] === -PAWN * us || b[t + 1] === -PAWN * us) {
      pos.ep = t + 10 * us; pos.zh ^= ZEH[pos.ep]; pos.zl ^= ZEL[pos.ep];
    }
  }
  if (us === BLACK) pos.fullmove++;
  pos.turn = -us; pos.zh ^= ZTH; pos.zl ^= ZTL;
  if (isInCheck(pos, us)) { unmakeMove(pos, m); return false; }
  return true;
}

function unmakeMove(pos, m) {
  const f = mfrom(m), t = mto(m), fl = mflags(m), h = --pos.ply;
  const us = -pos.turn;
  pos.turn = us;
  if (us === BLACK) pos.fullmove--;
  const piece = mpromo(m) ? PAWN * us : pos.board[t];
  pos.remove(t);
  pos.add(piece, f);
  if (pos.sCap[h]) pos.add(pos.sCap[h], t);
  if (fl & F_EP) pos.add(-PAWN * us, t + 10 * us);
  if (fl & F_CASTLE) {
    const rf = t > f ? f + 3 : f - 4, rt = t > f ? f + 1 : f - 1;
    pos.remove(rt); pos.add(ROOK * us, rf);
  }
  if (piece === KING * us) pos.kingSq[us + 1] = f;
  pos.castling = pos.sCastle[h]; pos.ep = pos.sEp[h]; pos.halfmove = pos.sHalf[h];
  pos.zh = pos.sZh[h]; pos.zl = pos.sZl[h];
}

function makeNull(pos) {
  const h = pos.ply++;
  pos.sCastle[h] = pos.castling; pos.sEp[h] = pos.ep; pos.sHalf[h] = pos.halfmove;
  pos.sCap[h] = 0; pos.sZh[h] = pos.zh; pos.sZl[h] = pos.zl;
  if (pos.ep) { pos.zh ^= ZEH[pos.ep]; pos.zl ^= ZEL[pos.ep]; pos.ep = 0; }
  pos.halfmove = 0;       // через null-ход повторения не ищем
  pos.turn = -pos.turn; pos.zh ^= ZTH; pos.zl ^= ZTL;
}
function unmakeNull(pos) {
  const h = --pos.ply;
  pos.turn = -pos.turn; pos.ep = pos.sEp[h]; pos.halfmove = pos.sHalf[h];
  pos.zh = pos.sZh[h]; pos.zl = pos.sZl[h];
}

// ---------- Оценка ----------
const MOB_MG = [0, 0, 4, 4, 2, 1], MOB_EG = [0, 0, 4, 4, 4, 2], MOB_BASE = [0, 0, 4, 6, 7, 13];
const ATT_W = [0, 0, 2, 2, 3, 5];
const PASS_MG = [0, 0, 5, 5, 15, 35, 70, 0], PASS_EG = [0, 10, 15, 30, 55, 100, 160, 0];
const wLo = new Int32Array(10), bLo = new Int32Array(10), wCnt = new Int32Array(10), bCnt = new Int32Array(10);
const pawnSq = new Int32Array(64), pieceSq = new Int32Array(64);
const zone = [new Uint32Array(120), new Uint32Array(120), new Uint32Array(120)];
let zoneStamp = 0;
const dist = (a, b) => Math.max(Math.abs((a / 10 | 0) - (b / 10 | 0)), Math.abs(a % 10 - b % 10));

function evaluate(pos) {
  const b = pos.board;
  let mg = pos.mg, eg = pos.eg, np = 0, nq = 0;
  wCnt.fill(0); bCnt.fill(0); wLo.fill(0); bLo.fill(99);
  // wLo: самый большой ряд белой пешки на вертикали, bLo: самый маленький ряд чёрной
  for (let i = 0; i < 64; i++) {
    const s = SQ120[i], p = b[s];
    if (p === 0) continue;
    if (p === PAWN) { const c = s % 10, r = s / 10 | 0; wCnt[c]++; if (r > wLo[c]) wLo[c] = r; pawnSq[np++] = s; }
    else if (p === -PAWN) { const c = s % 10, r = s / 10 | 0; bCnt[c]++; if (r < bLo[c]) bLo[c] = r; pawnSq[np++] = s; }
    else pieceSq[nq++] = s;
  }
  zoneStamp++;
  for (const side of [WHITE, BLACK]) {
    const k = pos.kingSq[side + 1], z = zone[side + 1];
    z[k] = zoneStamp;
    for (let i = 0; i < 8; i++) { z[k + QU[i]] = zoneStamp; }
    const front = k - 20 * side;
    if (front > 0 && front < 120) { z[front - 1] = z[front] = z[front + 1] = zoneStamp; }
  }
  for (let i = 0; i < np; i++) {
    const s = pawnSq[i], us = b[s], c = s % 10, r = s / 10 | 0;
    const own = us > 0 ? wCnt : bCnt;
    let m = 0, e = 0;
    if (own[c] > 1) { m -= 8; e -= 16; }
    const isolated = !own[c - 1] && !own[c + 1];
    if (isolated) { m -= 12; e -= 12; }
    if (b[s - 1] === us || b[s + 1] === us || b[s + 10 * us - 1] === us || b[s + 10 * us + 1] === us) { m += 7; e += 5; }
    let passed = true;
    for (let f = c - 1; f <= c + 1; f++)
      if (us > 0 ? bLo[f] < r : wLo[f] > r) { passed = false; break; }
    if (passed) {
      const adv = us > 0 ? 9 - r : r - 2;          // 1..6
      const stop = s - 10 * us;
      m += PASS_MG[adv]; e += PASS_EG[adv];
      if (adv >= 3) {
        e += (dist(pos.kingSq[-us + 1], stop) * 5 - dist(pos.kingSq[us + 1], stop) * 2) * (adv - 2);
        if (b[stop] !== 0) e -= PASS_EG[adv] >> 2;
      }
    }
    mg += us * m; eg += us * e;
  }
  let bw = 0, bb = 0;
  const attCnt = [0, 0, 0], attSum = [0, 0, 0];
  for (let i = 0; i < nq; i++) {
    const s = pieceSq[i], p = b[s], us = p > 0 ? 1 : -1, pt = p * us;
    if (pt === KING) continue;
    if (pt === BISHOP) { if (us > 0) bw++; else bb++; }
    const dirs = DIRS[pt], slide = pt !== KNIGHT, z = zone[-us + 1];
    let mob = 0, hits = 0;
    for (let j = 0; j < dirs.length; j++) {
      const d = dirs[j];
      let to = s + d;
      for (;;) {
        const t = b[to];
        if (t === OFF) break;
        if (z[to] === zoneStamp) hits++;
        if (t * us <= 0) {
          // поле, битое вражеской пешкой, мобильностью не считается
          if (b[to - 10 * us - 1] !== -PAWN * us && b[to - 10 * us + 1] !== -PAWN * us) mob++;
        }
        if (t !== 0 || !slide) break;
        to += d;
      }
    }
    mg += us * MOB_MG[pt] * (mob - MOB_BASE[pt]);
    eg += us * MOB_EG[pt] * (mob - MOB_BASE[pt]);
    if (hits) { attCnt[us + 1]++; attSum[us + 1] += ATT_W[pt] * hits; }
    if (pt === ROOK) {
      const c = s % 10, own = us > 0 ? wCnt : bCnt, opp = us > 0 ? bCnt : wCnt;
      if (!own[c]) { mg += us * (opp[c] ? 15 : 30); eg += us * 8; }
      if ((s / 10 | 0) === (us > 0 ? 3 : 8)) { mg += us * 10; eg += us * 20; }
    }
  }
  if (bw >= 2) { mg += 25; eg += 50; }
  if (bb >= 2) { mg -= 25; eg -= 50; }
  for (const us of [WHITE, BLACK]) {
    // атака на короля противника
    if (attCnt[us + 1] >= 2) {
      const u = attSum[us + 1];
      const hasQ = pieceSq.subarray(0, nq).some(s => b[s] === QUEEN * us);
      mg += us * Math.min(500, (u * u * (hasQ ? 3 : 1)) >> 2);
    }
    // пешечный щит своего короля
    const k = pos.kingSq[us + 1], kr = k / 10 | 0;
    if (us > 0 ? kr >= 8 : kr <= 3) {
      for (let d = -1; d <= 1; d++) {
        const s = k + d - 10 * us;
        if (b[s] === OFF) continue;
        if (b[s] === PAWN * us) mg += us * 14;
        else if (b[s - 10 * us] === PAWN * us) mg += us * 7;
        else { mg -= us * 12; if (!(us > 0 ? wCnt : bCnt)[s % 10]) mg -= us * 12; }
      }
    }
  }
  const ph = Math.min(24, pos.phase);
  let score = (mg * ph + eg * (24 - ph)) / 24;
  // без пешек небольшой материальный перевес обычно не выигрывается
  const strong = score > 0 ? wCnt : bCnt;
  if (!strong.some(x => x) && Math.abs(score) < 450) score /= 4;
  score = (score * (200 - pos.halfmove) / 200) | 0;
  return (pos.turn === WHITE ? score : -score) + 12;
}

function insufficient(pos) {
  if (pos.phase > 1) return false;
  for (let i = 0; i < 64; i++) { const p = pos.board[SQ120[i]]; if (p === PAWN || p === -PAWN) return false; }
  return true;
}
function isRepeat(pos) {
  const lim = Math.max(0, pos.ply - pos.halfmove);
  for (let j = pos.ply - 4; j >= lim; j -= 2) if (pos.sZh[j] === pos.zh && pos.sZl[j] === pos.zl) return true;
  return false;
}
function hasNonPawn(pos) {
  for (let i = 0; i < 64; i++) { const p = pos.board[SQ120[i]] * pos.turn; if (p > PAWN && p < KING) return true; }
  return false;
}

// ---------- SEE: выгоден ли размен на поле хода (порог в сантипешках) ----------
function leastAttacker(b, sq, side) {
  const pw = sq + 10 * side;
  if (b[pw - 1] === PAWN * side) return pw - 1;
  if (b[pw + 1] === PAWN * side) return pw + 1;
  for (let i = 0; i < 8; i++) if (b[sq + KN[i]] === KNIGHT * side) return sq + KN[i];
  let best = 0, bv = 99;
  for (let i = 0; i < 8; i++) {
    const d = QU[i], diag = d === -11 || d === -9 || d === 9 || d === 11;
    let s = sq + d;
    while (b[s] === 0) s += d;
    const pt = b[s] * side;
    if ((pt === QUEEN || pt === (diag ? BISHOP : ROOK)) && pt < bv) { best = s; bv = pt; }
  }
  if (best) return best;
  for (let i = 0; i < 8; i++) if (b[sq + QU[i]] === KING * side) return sq + QU[i];
  return 0;
}
const seeSq = new Int32Array(40), seePc = new Int32Array(40);
function see(pos, m, threshold) {
  if (mflags(m) & (F_EP | F_CASTLE) || mpromo(m)) return true;
  const b = pos.board, f = mfrom(m), t = mto(m);
  let bal = SEE_VAL[Math.abs(b[t])] - threshold;
  if (bal < 0) return false;
  bal = SEE_VAL[Math.abs(b[f])] - bal;
  if (bal <= 0) return true;
  let side = pos.turn, res = 1, n = 0;
  seeSq[n] = f; seePc[n++] = b[f]; b[f] = 0;
  for (;;) {
    side = -side;
    const a = leastAttacker(b, t, side);
    if (!a) break;
    res ^= 1;
    const pt = Math.abs(b[a]);
    if (pt === KING) { if (leastAttacker(b, t, -side)) res ^= 1; break; }
    bal = SEE_VAL[pt] - bal;
    seeSq[n] = a; seePc[n++] = b[a]; b[a] = 0;
    if (bal < res) break;
  }
  while (n) { n--; b[seeSq[n]] = seePc[n]; }
  return res === 1;
}

// ---------- Поиск ----------
const TIMEOUT = { timeout: true };
const now = () => performance.now();
const LMR = Array.from({ length: 64 }, (_, d) => Int8Array.from({ length: 64 }, (_, n) =>
  d && n ? Math.floor(0.8 + Math.log(d) * Math.log(n) / 2.3) : 0));

class Search {
  constructor(ttBits = 20) {
    const n = 1 << ttBits;
    this.mask = n - 1;
    this.ttKey = new Int32Array(n); this.ttMove = new Int32Array(n);
    this.ttScore = new Int16Array(n); this.ttEval = new Int16Array(n);
    this.ttDepth = new Int8Array(n); this.ttFlag = new Uint8Array(n);   // 1 exact, 2 lower, 3 upper
    this.moves = Array.from({ length: MAX_PLY + 1 }, () => new Int32Array(256));
    this.scores = Array.from({ length: MAX_PLY + 1 }, () => new Int32Array(256));
    this.quiets = Array.from({ length: MAX_PLY + 1 }, () => new Int32Array(256));
    this.history = new Int32Array(13 * 120);
    this.counter = new Int32Array(13 * 120);
    this.killers = new Int32Array((MAX_PLY + 2) * 2);
    this.evals = new Int32Array(MAX_PLY + 2);
    this.played = new Int32Array(MAX_PLY + 2);   // индекс (фигура, поле) предыдущего хода
    this.nodes = 0; this.start = 0; this.limit = 3000; this.stop = false;
    this.excluded = [];
  }

  probe(pos) { const i = pos.zl & this.mask; return this.ttFlag[i] && this.ttKey[i] === pos.zh ? i : -1; }
  save(pos, depth, score, flag, move, ev, ply) {
    const i = pos.zl & this.mask, same = this.ttKey[i] === pos.zh;
    if (same && flag !== 1 && depth < this.ttDepth[i] - 3) return;
    if (score > MATE_IN_MAX) score += ply; else if (score < -MATE_IN_MAX) score -= ply;
    if (move || !same) this.ttMove[i] = move;
    this.ttKey[i] = pos.zh; this.ttDepth[i] = depth; this.ttScore[i] = score; this.ttFlag[i] = flag; this.ttEval[i] = ev;
  }
  tick() {
    if ((++this.nodes & 1023) === 0 && this.canStop && now() - this.start > this.limit) { this.stop = true; throw TIMEOUT; }
  }

  scoreMoves(pos, n, ply, ttm) {
    const mv = this.moves[ply], sc = this.scores[ply], b = pos.board;
    const k1 = this.killers[ply * 2], k2 = this.killers[ply * 2 + 1];
    const cm = ply ? this.counter[this.played[ply - 1]] : 0;
    for (let i = 0; i < n; i++) {
      const m = mv[i], fl = mflags(m), pr = mpromo(m);
      if (m === ttm) sc[i] = 1 << 30;
      else if ((fl & F_CAP) || pr) {
        const victim = fl & F_EP ? PAWN : Math.abs(b[mto(m)]);
        const v = victim * 100 - Math.abs(b[mfrom(m)]) + (pr === QUEEN ? 800 : 0);
        sc[i] = (pr && pr !== QUEEN) ? -2000000 + v : (see(pos, m, -20) ? 1000000 + v : -1000000 + v);
      } else if (m === k1) sc[i] = 900000;
      else if (m === k2) sc[i] = 800000;
      else if (m === cm) sc[i] = 700000;
      else sc[i] = this.history[pidx(b[mfrom(m)]) * 120 + mto(m)];
    }
  }
  pick(ply, i, n) {
    const mv = this.moves[ply], sc = this.scores[ply];
    let best = i;
    for (let j = i + 1; j < n; j++) if (sc[j] > sc[best]) best = j;
    const m = mv[best], s = sc[best];
    mv[best] = mv[i]; sc[best] = sc[i]; mv[i] = m; sc[i] = s;
    return m;
  }
  bump(idx, bonus) { this.history[idx] += bonus - (this.history[idx] * Math.abs(bonus) / 16384 | 0); }

  negamax(pos, depth, alpha, beta, ply, allowNull) {
    if (depth <= 0) return this.quiesce(pos, alpha, beta, ply);
    this.tick();
    const root = ply === 0, pv = beta - alpha > 1;
    if (!root) {
      if (isRepeat(pos) || insufficient(pos)) return 0;
      if (pos.halfmove >= 100) return isInCheck(pos, pos.turn) && !genLegal(pos).length ? -MATE + ply : 0;
      alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
      if (alpha >= beta) return alpha;
    }
    const inCheck = isInCheck(pos, pos.turn);
    if (ply >= MAX_PLY - 1) return evaluate(pos);

    const e = this.probe(pos);
    let ttm = 0, ttScore = 0, ttFlag = 0;
    if (e >= 0) {
      ttm = this.ttMove[e]; ttScore = this.ttScore[e]; ttFlag = this.ttFlag[e];
      if (ttScore > MATE_IN_MAX) ttScore -= ply; else if (ttScore < -MATE_IN_MAX) ttScore += ply;
      if (!pv && this.ttDepth[e] >= depth && pos.halfmove < 90 &&
          (ttFlag === 1 || (ttFlag === 2 && ttScore >= beta) || (ttFlag === 3 && ttScore <= alpha))) return ttScore;
    }
    const raw = inCheck ? 0 : (e >= 0 ? this.ttEval[e] : evaluate(pos));
    let ev = raw;
    if (!inCheck && ttFlag && (ttFlag === 1 || (ttFlag === 2 ? ttScore > ev : ttScore < ev))) ev = ttScore;
    this.evals[ply] = inCheck ? -INF : raw;
    const improving = !inCheck && ply >= 2 && raw > this.evals[ply - 2];
    this.killers[(ply + 1) * 2] = this.killers[(ply + 1) * 2 + 1] = 0;

    if (!pv && !inCheck && Math.abs(beta) < MATE_IN_MAX) {
      if (depth <= 7 && ev - 80 * (depth - (improving ? 1 : 0)) >= beta) return ev;
      if (depth <= 3 && ev + 200 * depth < alpha) {
        const q = this.quiesce(pos, alpha, beta, ply);
        if (q <= alpha) return q;
      }
      if (allowNull && depth >= 3 && ev >= beta && hasNonPawn(pos)) {
        const R = 3 + (depth / 4 | 0) + Math.min(3, (ev - beta) / 200 | 0);
        this.played[ply] = 0;
        makeNull(pos);
        const s = -this.negamax(pos, depth - 1 - R, -beta, -beta + 1, ply + 1, false);
        unmakeNull(pos);
        if (s >= beta) return s > MATE_IN_MAX ? beta : s;
      }
    }
    if (depth >= 4 && !ttm) depth--;

    const n = generate(pos, this.moves[ply], false);
    this.scoreMoves(pos, n, ply, ttm);
    let best = -INF, bestMove = 0, legal = 0, nq = 0;
    const origAlpha = alpha;
    for (let i = 0; i < n; i++) {
      const m = this.pick(ply, i, n);
      if (root && this.excluded.includes(m)) continue;
      const quiet = !(mflags(m) & F_CAP) && !mpromo(m);
      const idx = pidx(pos.board[mfrom(m)]) * 120 + mto(m);
      const order = this.scores[ply][i];
      if (!root && !inCheck && best > -MATE_IN_MAX) {
        if (quiet) {
          if (depth <= 6 && legal > 3 + depth * depth * (improving ? 2 : 1)) continue;
          if (!pv && depth <= 6 && order < 700000 && ev + 120 + 100 * depth <= alpha) continue;
          if (depth <= 6 && !see(pos, m, -60 * depth)) continue;
        } else if (depth <= 5 && order < 0 && !see(pos, m, -100 * depth)) continue;
      }
      if (!makeMove(pos, m)) continue;
      legal++;
      this.played[ply] = idx;
      const check = isInCheck(pos, pos.turn);
      const ext = check && ply < 2 * this.rootDepth ? 1 : 0;
      const nd = depth - 1 + ext;
      let score;
      if (legal === 1) score = -this.negamax(pos, nd, -beta, -alpha, ply + 1, true);
      else {
        let r = 0;
        if (depth >= 3 && quiet && legal > (pv ? 4 : 2)) {
          r = LMR[Math.min(depth, 63)][Math.min(legal, 63)];
          if (pv) r--;
          if (!improving) r++;
          if (check || inCheck) r--;
          if (order >= 700000) r--;
          else r -= Math.max(-2, Math.min(2, order / 6000 | 0));
          r = Math.max(0, Math.min(r, nd - 1));
        }
        score = -this.negamax(pos, nd - r, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && r) score = -this.negamax(pos, nd, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && score < beta) score = -this.negamax(pos, nd, -beta, -alpha, ply + 1, true);
      }
      unmakeMove(pos, m);
      if (score > best) {
        best = score;
        if (score > alpha) {
          bestMove = m; alpha = score;
          if (root) { this.rootMove = m; this.rootScore = score; }
          if (alpha >= beta) {
            if (quiet) {
              const bonus = Math.min(1600, 16 * depth * depth);
              this.bump(idx, bonus);
              for (let j = 0; j < nq; j++) {
                const q = this.quiets[ply][j];
                this.bump(pidx(pos.board[mfrom(q)]) * 120 + mto(q), -bonus);
              }
              if (this.killers[ply * 2] !== m) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
              if (ply) this.counter[this.played[ply - 1]] = m;
            }
            break;
          }
        }
      }
      if (quiet) this.quiets[ply][nq++] = m;
    }
    if (!legal) return inCheck ? -MATE + ply : 0;
    if (!(root && this.excluded.length))
      this.save(pos, depth, best, best >= beta ? 2 : (best > origAlpha ? 1 : 3), bestMove, raw, ply);
    return best;
  }

  quiesce(pos, alpha, beta, ply) {
    this.tick();
    if (insufficient(pos)) return 0;
    const inCheck = isInCheck(pos, pos.turn);
    if (ply >= MAX_PLY - 1) return evaluate(pos);
    const e = this.probe(pos);
    let ttm = 0;
    if (e >= 0) {
      ttm = this.ttMove[e];
      let s = this.ttScore[e];
      const f = this.ttFlag[e];
      if (s > MATE_IN_MAX) s -= ply; else if (s < -MATE_IN_MAX) s += ply;
      if (beta - alpha === 1 && (f === 1 || (f === 2 && s >= beta) || (f === 3 && s <= alpha))) return s;
    }
    let best = -INF, raw = 0;
    if (!inCheck) {
      raw = e >= 0 ? this.ttEval[e] : evaluate(pos);
      best = raw;
      if (best >= beta) return best;
      if (best > alpha) alpha = best;
    }
    const n = generate(pos, this.moves[ply], !inCheck);
    this.scoreMoves(pos, n, ply, ttm);
    let legal = 0, bestMove = 0;
    for (let i = 0; i < n; i++) {
      const m = this.pick(ply, i, n);
      if (!inCheck) {
        const gain = mflags(m) & F_EP ? 100 : SEE_VAL[Math.abs(pos.board[mto(m)])];
        if (!mpromo(m) && raw + gain + 200 <= alpha) continue;
        if (!see(pos, m, 0)) continue;
      }
      if (!makeMove(pos, m)) continue;
      legal++;
      this.played[ply] = 0;
      const score = -this.quiesce(pos, -beta, -alpha, ply + 1);
      unmakeMove(pos, m);
      if (score > best) {
        best = score;
        if (score > alpha) { alpha = score; bestMove = m; if (score >= beta) break; }
      }
    }
    if (inCheck && !legal) return -MATE + ply;
    this.save(pos, 0, best, best >= beta ? 2 : 3, bestMove, raw, ply);
    return best;
  }

  // итерация одной глубины с aspiration window
  aspirate(pos, depth, prev) {
    let delta = 18;
    let alpha = depth >= 5 ? Math.max(-INF, prev - delta) : -INF;
    let beta = depth >= 5 ? Math.min(INF, prev + delta) : INF;
    for (;;) {
      const s = this.negamax(pos, depth, alpha, beta, 0, false);
      if (s <= alpha) { beta = (alpha + beta) >> 1; alpha = Math.max(-INF, s - delta); }
      else if (s >= beta) beta = Math.min(INF, s + delta);
      else return s;
      delta += delta >> 1;
    }
  }

  // Возвращает [{move, score}] для multiPV лучших ходов, по убыванию
  searchMultiPV(pos, opts = {}) {
    const hard = opts.timeMs || 3000, soft = opts.softMs || hard * 0.5;
    const maxDepth = Math.min(opts.maxDepth || 64, 64);
    pos.trim();
    const legal = genLegal(pos);
    if (!legal.length) return [{ move: 0, score: isInCheck(pos, pos.turn) ? -MATE : 0 }];
    const mpv = Math.min(Math.max(1, opts.multiPV || 1), legal.length);
    this.start = now(); this.limit = hard; this.nodes = 0; this.stop = false; this.canStop = false;
    this.killers.fill(0);
    for (let i = 0; i < this.history.length; i++) this.history[i] >>= 2;
    const rootPly = pos.ply, saved = pos.board.slice();
    const snap = [pos.mg, pos.eg, pos.phase, pos.kingSq.slice(), pos.fullmove, pos.turn, pos.castling, pos.ep, pos.halfmove, pos.zh, pos.zl];
    let results = [{ move: legal[0], score: 0 }], stable = 0;
    for (let d = 1; d <= maxDepth; d++) {
      const cur = [];
      this.rootDepth = d; this.excluded = [];
      try {
        for (let k = 0; k < mpv; k++) {
          this.rootMove = 0;
          const prev = results[k] ? results[k].score : 0;
          const score = this.aspirate(pos, d, prev);
          cur.push({ move: this.rootMove, score });
          this.excluded.push(this.rootMove);
        }
      } catch (err) {
        if (err !== TIMEOUT) throw err;
        // восстанавливаем позицию, прерванную посреди перебора
        pos.ply = rootPly; pos.board.set(saved);
        [pos.mg, pos.eg, pos.phase, pos.kingSq, pos.fullmove, pos.turn, pos.castling, pos.ep, pos.halfmove, pos.zh, pos.zl] = snap;
        break;
      }
      cur.sort((a, b) => b.score - a.score);
      stable = d > 1 && cur[0].move === results[0].move ? stable + 1 : 0;
      const drop = d > 4 && results[0].score - cur[0].score > 30;
      results = cur;
      this.canStop = true;
      const el = now() - this.start;
      if (opts.onInfo) opts.onInfo({ depth: d, results: cur, nodes: this.nodes, time: el / 1000 });
      if (opts.stopOnMate !== false && Math.abs(cur[0].score) > MATE_IN_MAX && d > MATE - Math.abs(cur[0].score) + 2) break;
      const factor = (stable >= 5 ? 0.7 : 1) * (drop ? 1.6 : 1);
      if (soft < hard ? el > soft * factor : el > hard * 0.6) break;
    }
    this.excluded = [];
    return results;
  }

  // options: { timeMs, maxDepth, onInfo }
  search(pos, { timeMs = 3000, maxDepth = 64, onInfo } = {}) {
    const r = this.searchMultiPV(pos, {
      timeMs, maxDepth,
      onInfo: onInfo && (i => onInfo({ depth: i.depth, score: i.results[0].score, nodes: i.nodes, time: i.time, move: moveToUci(i.results[0].move) })),
    });
    return r[0];
  }
}

// ---------- UCI / FEN / утилиты ----------
const sqToUci = s => "abcdefgh"[s % 10 - 1] + (10 - (s / 10 | 0));
const uciToSq = s => 21 + (8 - Number(s[1])) * 10 + "abcdefgh".indexOf(s[0]);
function moveToUci(m) {
  if (!m) return "0000";
  return sqToUci(mfrom(m)) + sqToUci(mto(m)) + (mpromo(m) ? "  nbrq"[mpromo(m)] : "");
}
function genLegal(pos) {
  const buf = new Int32Array(256), n = generate(pos, buf, false), out = [];
  for (let i = 0; i < n; i++) if (makeMove(pos, buf[i])) { unmakeMove(pos, buf[i]); out.push(buf[i]); }
  return out;
}
function parseUci(pos, uci) {
  uci = uci.trim().toLowerCase();
  if (uci.length < 4) return 0;
  const f = uciToSq(uci), t = uciToSq(uci.slice(2));
  const promo = uci.length >= 5 ? ({ n: KNIGHT, b: BISHOP, r: ROOK, q: QUEEN }[uci[4]] || QUEEN) : 0;
  return genLegal(pos).find(m => mfrom(m) === f && mto(m) === t && mpromo(m) === promo) || 0;
}
function applyUciMoves(pos, list) {
  for (const s of list) {
    const m = parseUci(pos, s);
    if (!m) break;                 // после непонятного хода позиция уже не та
    pos.trim(); makeMove(pos, m);
  }
  return pos;
}
function fromFen(fen) {
  const [place, turn = "w", cast = "-", ep = "-", hm = "0", fm = "1"] = fen.trim().split(/\s+/);
  const p = new Position();
  place.split("/").forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") { c += Number(ch); continue; }
      const pt = " pnbrqk".indexOf(ch.toLowerCase()), v = ch === ch.toUpperCase() ? pt : -pt, s = 21 + r * 10 + c;
      p.add(v, s);
      if (pt === KING) p.kingSq[(v > 0 ? 1 : -1) + 1] = s;
      c++;
    }
  });
  p.turn = turn === "b" ? BLACK : WHITE;
  p.castling = (cast.includes("K") ? 1 : 0) | (cast.includes("Q") ? 2 : 0) | (cast.includes("k") ? 4 : 0) | (cast.includes("q") ? 8 : 0);
  p.halfmove = Number(hm) || 0; p.fullmove = Number(fm) || 1;
  p.zh ^= ZCH[p.castling]; p.zl ^= ZCL[p.castling];
  if (ep !== "-") {
    const s = uciToSq(ep), us = p.turn;
    if (p.board[s + 10 * us - 1] === PAWN * us || p.board[s + 10 * us + 1] === PAWN * us) { p.ep = s; p.zh ^= ZEH[s]; p.zl ^= ZEL[s]; }
  }
  if (p.turn === BLACK) { p.zh ^= ZTH; p.zl ^= ZTL; }
  return p;
}
function perft(pos, depth) {
  if (depth === 0) return 1;
  const buf = new Int32Array(256), n = generate(pos, buf, false);
  let total = 0;
  for (let i = 0; i < n; i++) if (makeMove(pos, buf[i])) { total += perft(pos, depth - 1); unmakeMove(pos, buf[i]); }
  return total;
}

const ChessEngine = { Position, Search, fromFen, perft, moveToUci, parseUci, applyUciMoves, evaluate, genLegal, makeMove, isInCheck };
if (typeof module !== "undefined") module.exports = ChessEngine;
if (typeof window !== "undefined") Object.assign(window, ChessEngine);

// ===== UCI Adapter (postMessage / onmessage) + MultiPV =====
(function () {
  let posArgs = ['startpos'], multiPV = 1, hashBits = 20, inst = null;
  const send = line => { if (typeof postMessage === 'function') postMessage(line); };
  const formatScore = s => Math.abs(s) > MATE_IN_MAX
    ? 'mate ' + (s > 0 ? 1 : -1) * Math.ceil((MATE - Math.abs(s)) / 2) : 'cp ' + s;

  function buildPos(args) {
    const mi = args.indexOf('moves');
    const head = mi >= 0 ? args.slice(0, mi) : args;
    let p = null;
    if (head[0] === 'startpos') p = Position.start();
    else if (head[0] === 'fen') p = fromFen(head.slice(1).join(' '));
    if (p && mi >= 0) applyUciMoves(p, args.slice(mi + 1));
    return p;
  }

  function go(args) {
    const pos = buildPos(posArgs);
    if (!pos) return;
    const t = { movetime: 0, wtime: 0, btime: 0, winc: 0, binc: 0, movestogo: 0, depth: 0 };
    for (let i = 0; i + 1 < args.length; i++) if (Object.prototype.hasOwnProperty.call(t, args[i])) t[args[i]] = parseInt(args[i + 1], 10) || 0;
    const left = pos.turn > 0 ? t.wtime : t.btime, inc = pos.turn > 0 ? t.winc : t.binc;
    let soft, hard;
    if (t.movetime) soft = hard = t.movetime;
    else if (left) {
      const mtg = t.movestogo > 0 ? Math.min(t.movestogo, 40) : 25;
      soft = Math.min(left / mtg + inc * 0.8, left * 0.5);
      hard = Math.min(soft * 4, left * 0.8);
    } else soft = hard = t.depth ? 1e9 : 3000;
    soft = Math.max(10, soft); hard = Math.max(soft, hard);
    if (!inst) inst = new Search(hashBits);
    const results = inst.searchMultiPV(pos, {
      timeMs: hard, softMs: soft, maxDepth: t.depth || 64, multiPV,
      onInfo(info) {
        const nps = info.time > 0 ? Math.round(info.nodes / info.time) : 0;
        info.results.forEach((r, i) => send(`info depth ${info.depth} multipv ${i + 1} score ${formatScore(r.score)} nodes ${info.nodes} nps ${nps} time ${Math.round(info.time * 1000)} pv ${moveToUci(r.move)}`));
      },
    });
    send('bestmove ' + moveToUci(results[0].move));
  }

  function handle(e) {
    const line = ((typeof e === 'string' ? e : e && e.data) || '').trim();
    if (!line) return;
    const parts = line.split(/\s+/);
    switch (parts[0]) {
      case 'uci':
        send('id name ChessAssist Custom Engine v3'); send('id author erafox');
        send('option name MultiPV type spin default 1 min 1 max 6');
        send('option name Hash type spin default 16 min 1 max 256');
        send('uciok'); break;
      case 'isready': send('readyok'); break;
      case 'setoption': {
        const ni = parts.indexOf('name'), vi = parts.indexOf('value');
        if (ni < 0 || vi < 0) break;
        const name = parts.slice(ni + 1, vi).join(' ').toLowerCase(), v = parseInt(parts[vi + 1], 10) || 1;
        if (name === 'multipv') multiPV = Math.max(1, Math.min(6, v));
        if (name === 'hash') { hashBits = Math.max(16, Math.min(24, Math.floor(Math.log2(Math.max(1, v) * 65536)))); inst = null; }
        break;
      }
      case 'ucinewgame': posArgs = ['startpos']; inst = null; break;
      case 'position': posArgs = parts.slice(1); break;
      case 'go': go(parts.slice(1)); break;
      // 'stop': поиск синхронный, лимит времени задаётся в go
    }
  }
  if (typeof module === "undefined" || typeof postMessage === 'function') onmessage = handle;
})();
