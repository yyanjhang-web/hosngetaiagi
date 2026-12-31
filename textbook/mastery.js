/* =========================================================
   台語課文系統 - 精熟課文模組 (mastery.js - 前半部)
   包含：台羅數字轉調號引擎、寬容比對器、現有課文 DOM 自動解析器
   ========================================================= */

window.MasteryCore = (function () {
    'use strict';

    // -----------------------------------------------------
    // 0. 精準音檔時間軸設定區（未來用 ?sync=1 匯出後直接貼於此處）
    //    格式範例：
    //    "B1L1": { "p1_s1": [0.0, 4.2], "p1_s2": [4.2, 9.8] }
    // -----------------------------------------------------
const BUILTIN_AUDIO_SYNC = {
   "B1L2": {
    "p1_s1": [
      0,
      9.18
    ],
    "p1_s2": [
      9.18,
      14.57
    ],
    "p1_s3": [
      14.57,
      21.8
    ],
    "p2_s1": [
      0,
      5.12
    ],
    "p2_s2": [
      5.12,
      10.08
    ],
    "p2_s3": [
      10.08,
      17.47
    ],
    "p3_s1": [
      0,
      4.51
    ],
    "p3_s2": [
      4.51,
      10.7
    ],
    "p3_s3": [
      10.7,
      18.74
    ],
    "p4_s1": [
      0,
      7.45
    ],
    "p4_s2": [
      7.45,
      14.97
    ],
    "p4_s3": [
      14.97,
      21.85
    ],
    "p5_s1": [
      0,
      5.28
    ],
    "p5_s2": [
      5.28,
      9.78
    ],
    "p5_s3": [
      9.78,
      14.27
    ],
    "p5_s4": [
      14.27,
      19.17
    ],
    "p5_s5": [
      19.17,
      23.53
    ],
    "p6_s1": [
      0,
      7.11
    ],
    "p6_s2": [
      7.11,
      10.03
    ],
    "p6_s3": [
      10.03,
      15.35
    ],
    "p6_s4": [
      15.35,
      19.42
    ],
    "p6_s5": [
      19.42,
      25.04
    ],
    "p7_s1": [
      0,
      2.98
    ],
    "p7_s2": [
      2.98,
      8.24
    ],
    "p7_s3": [
      8.24,
      18.86
    ],
    "p7_s4": [
      18.86,
      27.63
    ],
    "p8_s1": [
      0,
      5.73
    ],
    "p8_s2": [
      5.73,
      9.65
    ],
    "p8_s3": [
      9.65,
      13.95
    ]
  },
   "B3L2": {
    "p1_s1": [
      0,
      14.29
    ],
    "p2_s1": [
      0,
      5.8
    ],
    "p2_s2": [
      5.8,
      11.95
    ],
    "p2_s3": [
      11.95,
      18.56
    ],
    "p2_s4": [
      18.56,
      25.33
    ],
    "p2_s5": [
      25.33,
      38.48
    ],
    "p3_s1": [
      0,
      3.21
    ],
    "p3_s2": [
      3.21,
      7.5
    ],
    "p3_s3": [
      7.5,
      10.34
    ],
    "p3_s4": [
      10.34,
      12.69
    ],
    "p3_s5": [
      12.69,
      15.46
    ],
    "p3_s6": [
      15.46,
      23.12
    ],
    "p4_s1": [
      0,
      3.3
    ],
    "p4_s2": [
      3.3,
      8.92
    ],
    "p5_s1": [
      0,
      1.64
    ],
    "p5_s2": [
      1.64,
      5.29
    ],
    "p5_s3": [
      5.29,
      12.25
    ],
    "p6_s1": [
      0,
      3.3
    ],
    "p6_s2": [
      3.3,
      5.24
    ],
    "p6_s3": [
      5.24,
      11.46
    ],
    "p7_s1": [
      0,
      8.3
    ],
    "p7_s2": [
      8.3,
      24.28
    ]
  }
};
    function getAudioSyncRange(lessonId, sentId) {
        const externalMap = window.MASTERY_AUDIO_SYNC && window.MASTERY_AUDIO_SYNC[lessonId];
        const builtinMap = BUILTIN_AUDIO_SYNC[lessonId];
        const pair = (externalMap && externalMap[sentId]) || (builtinMap && builtinMap[sentId]);
        if (Array.isArray(pair) && pair.length >= 2) {
            const start = Number(pair[0]);
            const end = Number(pair[1]);
            if (!isNaN(start) && !isNaN(end) && end > start) {
                return { start: start, end: end, isSynced: true };
            }
        }
        return null;
    }

    function setTempAudioSync(lessonId, lessonSyncMap) {
        if (!window.MASTERY_AUDIO_SYNC) window.MASTERY_AUDIO_SYNC = {};
        window.MASTERY_AUDIO_SYNC[lessonId] = lessonSyncMap || {};
    }

    // -----------------------------------------------------
    // 1. 教育部台羅調號轉換與比對引擎
    // -----------------------------------------------------
    const TONE_MARKS = {
        '1': '',
        '2': '\u0301', // 陰上 (acute)
        '3': '\u0300', // 陰去 (grave)
        '4': '',
        '5': '\u0302', // 陽平 (circumflex)
        '6': '\u030C', // 陽上 (caron)
        '7': '\u0304', // 陽去 (macron)
        '8': '\u030D', // 陽入 (vertical line above)
        '9': '\u030B'  // 第九調 (double acute)
    };

    function applyToneToSyllable(rawSyllable) {
        const match = rawSyllable.match(/^([a-zA-Z\u0300-\u036f]+)([1-9])$/);
        if (!match) return rawSyllable;

        const base = match[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const toneNum = match[2];
        const mark = TONE_MARKS[toneNum] || '';
        if (!mark) return base;

        const lower = base.toLowerCase();
        let targetIdx = -1;

        const idxA = lower.indexOf('a');
        if (idxA !== -1) {
            targetIdx = idxA;
        } else if (lower.indexOf('oo') !== -1) {
            targetIdx = lower.indexOf('oo');
        } else if (lower.indexOf('e') !== -1) {
            targetIdx = lower.indexOf('e');
        } else if (lower.indexOf('o') !== -1) {
            targetIdx = lower.indexOf('o');
        } else {
            const lastIU = Math.max(lower.lastIndexOf('i'), lower.lastIndexOf('u'));
            if (lastIU !== -1) {
                targetIdx = lastIU;
            } else if (lower.indexOf('m') !== -1) {
                targetIdx = lower.indexOf('m');
            } else if (lower.indexOf('ng') !== -1) {
                targetIdx = lower.indexOf('ng');
            }
        }

        if (targetIdx === -1) return base;

        const result = base.slice(0, targetIdx + 1) + mark + base.slice(targetIdx + 1);
        return result.normalize('NFC');
    }

    function convertNumbersToTailo(str) {
        if (!str) return '';
        const nfd = str.normalize('NFD');
        const converted = nfd.replace(/[a-zA-Z\u0300-\u036f]+[1-9]/g, function (seg) {
            return applyToneToSyllable(seg);
        });
        return converted.normalize('NFC');
    }

    function stripTonesAndSep(str) {
        return convertNumbersToTailo(str)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
    }

    function normalizeForExact(str) {
        return convertNumbersToTailo(str)
            .normalize('NFC')
            .toLowerCase()
            .replace(/[-\s'’]+/g, '')
            .trim();
    }

    function compareTailo(userInput, targetTailo) {
        const cleanedInput = (userInput || '').trim();
        if (!cleanedInput) return 'wrong';

        const normUser = normalizeForExact(cleanedInput);
        const normTarget = normalizeForExact(targetTailo);

        if (normUser === normTarget) {
            return 'correct';
        }

        const baseUser = stripTonesAndSep(cleanedInput);
        const baseTarget = stripTonesAndSep(targetTailo);
        if (baseUser && baseUser === baseTarget) {
            return 'almost';
        }

        return 'wrong';
    }

    function makeSyllableHint(tailo) {
        if (!tailo) return '';
        return tailo
            .split(/(--|-)/)
            .map(function (part) {
                if (part === '-' || part === '--') return part;
                const trimmed = part.trim();
                if (!trimmed) return '';
                const base = trimmed.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                if (base.length <= 1) return '_';
                return base[0] + '_'.repeat(Math.min(base.length - 1, 3));
            })
            .join('');
    }

    // -----------------------------------------------------
    // 2. 現有 HTML 課文 DOM 自動解析器
    // -----------------------------------------------------
    function extractRubyInfo(rubyEl) {
        const rtEl = rubyEl.querySelector('rt');
        const tl = rtEl ? rtEl.textContent.trim() : '';

        let han = '';
        for (let i = 0; i < rubyEl.childNodes.length; i++) {
            const child = rubyEl.childNodes[i];
            if (child.nodeName !== 'RT') {
                han += child.textContent;
            }
        }
        han = han.trim();

        const isVocab = !!rubyEl.querySelector('.vocab-highlight');
        return { han: han, tl: tl, isVocab: isVocab };
    }

    function hasLatinLetter(str) {
        return /[a-zA-Z]/.test(str || '');
    }

    function tokenizeParagraph(pEl) {
        const rawItems = [];
        const nodes = Array.from(pEl.childNodes);

        nodes.forEach(function (node) {
            if (node.nodeName === 'RUBY') {
                rawItems.push({ type: 'ruby', info: extractRubyInfo(node) });
            } else if (node.nodeName === 'BR') {
                rawItems.push({ type: 'break' });
            } else if (node.nodeType === Node.TEXT_NODE) {
                const txt = node.textContent.replace(/\s+/g, '');
                if (txt.length > 0) {
                    const chars = txt.match(/⋯⋯|\.\.\.|./gu) || [];
                    chars.forEach(function (ch) {
                        rawItems.push({ type: 'punct', text: ch });
                    });
                }
            }
        });

        const tokens = [];
        let currentWord = null;

        function flushWord() {
            if (!currentWord) return;
            tokens.push({
                type: 'word',
                han: currentWord.han,
                tl: currentWord.tl,
                vocab: currentWord.vocab,
                trainable: hasLatinLetter(currentWord.tl)
            });
            currentWord = null;
        }

        for (let i = 0; i < rawItems.length; i++) {
            const item = rawItems[i];
            if (item.type === 'ruby') {
                const info = item.info;
                const startsWithLightTone = info.tl.startsWith('--');

                if (currentWord) {
                    const prevEndsWithHyphen = currentWord.tl.endsWith('-');
                    if (prevEndsWithHyphen || startsWithLightTone) {
                        currentWord.han += info.han;
                        currentWord.tl += info.tl;
                        currentWord.vocab = currentWord.vocab || info.isVocab;
                        continue;
                    } else {
                        flushWord();
                    }
                }

                currentWord = {
                    han: info.han,
                    tl: info.tl,
                    vocab: info.isVocab
                };
            } else if (item.type === 'break') {
                flushWord();
                tokens.push({ type: 'break' });
            } else if (item.type === 'punct') {
                flushWord();
                tokens.push({ type: 'punct', text: item.text });
            }
        }
        flushWord();

        return tokens;
    }

    /**
     * 依音節數與標點停頓估算該句朗讀時間權重
     */
    function estimateSentenceWeight(sentTokens) {
        const pausePuncts = new Set(['，', '。', '！', '？', '；', '：', '、', '⋯⋯']);
        let weight = 0;
        sentTokens.forEach(function (tk) {
            if (tk.type === 'word') {
                const sylCount = (tk.tl || '').split(/-+/).filter(Boolean).length || 1;
                weight += sylCount;
            } else if (tk.type === 'punct' && pausePuncts.has(tk.text)) {
                weight += 0.8;
            }
        });
        return Math.max(weight, 1);
    }

    /**
     * 將 token 陣列組回純文字（供上一句提示與打點工具顯示）
     */
    function buildPlainText(sentTokens) {
        const han = sentTokens
            .map(function (tk) { return tk.type === 'word' ? tk.han : tk.text; })
            .join('');
        const tl = sentTokens
            .map(function (tk) { return tk.type === 'word' ? tk.tl : tk.text; })
            .join(' ')
            .replace(/\s+([，。！？；：、」』）])/g, '$1')
            .replace(/([「『（])\s+/g, '$1');
        return { han: han, tl: tl };
    }

    function splitIntoSentences(tokens, audioSrc, paraIndex) {
        const majorEndings = new Set(['。', '！', '？', '；']);
        const closingQuotes = new Set(['」', '』', '）', ')']);
        const minorBreaks = new Set(['，', '：', '⋯⋯']);

        const rawSentences = [];
        let buf = [];

        for (let i = 0; i < tokens.length; i++) {
            const tk = tokens[i];
            if (tk.type === 'break') {
                if (buf.length > 0) {
                    rawSentences.push(buf);
                    buf = [];
                }
                continue;
            }

            buf.push(tk);

            if (tk.type === 'punct' && majorEndings.has(tk.text)) {
                if (i + 1 < tokens.length && tokens[i + 1].type === 'punct' && closingQuotes.has(tokens[i + 1].text)) {
                    buf.push(tokens[i + 1]);
                    i++;
                }
                rawSentences.push(buf);
                buf = [];
            }
        }
        if (buf.length > 0) {
            rawSentences.push(buf);
        }

        const MAX_WORDS = 12;
        const MIN_WORDS_BEFORE_SPLIT = 5;
        const finalSentences = [];

        rawSentences.forEach(function (sent) {
            const wordCount = sent.filter(function (t) { return t.type === 'word'; }).length;
            if (wordCount === 0) return;

            if (wordCount <= MAX_WORDS) {
                finalSentences.push(sent);
                return;
            }

            let subBuf = [];
            let subWords = 0;

            for (let i = 0; i < sent.length; i++) {
                const tk = sent[i];
                subBuf.push(tk);
                if (tk.type === 'word') subWords++;

                const remainingWords = sent
                    .slice(i + 1)
                    .filter(function (t) { return t.type === 'word'; }).length;

                if (
                    tk.type === 'punct' &&
                    minorBreaks.has(tk.text) &&
                    subWords >= MIN_WORDS_BEFORE_SPLIT &&
                    remainingWords >= 4
                ) {
                    finalSentences.push(subBuf);
                    subBuf = [];
                    subWords = 0;
                }
            }
            if (subBuf.length > 0) {
                finalSentences.push(subBuf);
            }
        });

        const validSentences = finalSentences.filter(function (s) {
            return s.some(function (t) { return t.type === 'word'; });
        });

        // 計算本段總音節權重，估算各句在整段音檔內的區間比例
        const weights = validSentences.map(estimateSentenceWeight);
        const totalWeight = weights.reduce(function (acc, w) { return acc + w; }, 0) || 1;
        let accWeight = 0;

        return validSentences.map(function (sTokens, idx) {
            const estStartRatio = accWeight / totalWeight;
            accWeight += weights[idx];
            const estEndRatio = accWeight / totalWeight;
            const prevSentence = idx > 0 ? buildPlainText(validSentences[idx - 1]) : null;
            const plain = buildPlainText(sTokens);

            return {
                id: 'p' + (paraIndex + 1) + '_s' + (idx + 1),
                paraNum: paraIndex + 1,
                paraSentIndex: idx + 1,
                paraSentTotal: validSentences.length,
                estStartRatio: estStartRatio,
                estEndRatio: estEndRatio,
                prevSentence: prevSentence,
                plainHan: plain.han,
                plainTl: plain.tl,
                audioSrc: audioSrc || '',
                tokens: sTokens
            };
        });
    }

    function parseLesson(lessonId) {
        const container = document.getElementById(lessonId);
        if (!container) return null;

        const paragraphs = Array.from(container.querySelectorAll('p'));
        if (paragraphs.length === 0) return null;

        const h3 = container.querySelector('h3');
        let titleHan = lessonId;
        if (h3) {
            const rubies = h3.querySelectorAll('ruby');
            if (rubies.length > 0) {
                titleHan = Array.from(rubies)
                    .map(function (r) { return extractRubyInfo(r).han; })
                    .join('');
            } else {
                titleHan = h3.textContent.trim();
            }
        }

        const sentences = [];
        paragraphs.forEach(function (pEl, pIdx) {
            let audioSrc = '';
            let prev = pEl.previousElementSibling;
            if (prev && prev.classList.contains('audio-player')) {
                audioSrc = prev.getAttribute('data-src') || '';
            }

            const pTokens = tokenizeParagraph(pEl);
            const pSentences = splitIntoSentences(pTokens, audioSrc, pIdx);
            pSentences.forEach(function (s) {
                sentences.push(s);
            });
        });

        if (sentences.length === 0) return null;

        return {
            lessonId: lessonId,
            title: titleHan,
            sentences: sentences
        };
    }

    function shuffleCards(arr) {
        const copy = arr.slice();
        if (copy.length <= 1) return copy;

        let attempts = 0;
        do {
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = copy[i];
                copy[i] = copy[j];
                copy[j] = tmp;
            }
            attempts++;
        } while (
            attempts < 6 &&
            copy.every(function (item, idx) { return item.origIdx === arr[idx].origIdx; })
        );

        return copy;
    }

    return {
        convertNumbersToTailo: convertNumbersToTailo,
        compareTailo: compareTailo,
        makeSyllableHint: makeSyllableHint,
        parseLesson: parseLesson,
        shuffleCards: shuffleCards,
        getAudioSyncRange: getAudioSyncRange,
        setTempAudioSync: setTempAudioSync
    };
})();
/* =========================================================
   台語課文系統 - 精熟課文模組 (mastery.js - 中段)
   包含：自動插入「精熟課文」按鈕、全螢幕視窗、音檔控制、Lv.1 詞塊重組
   ========================================================= */

window.MasteryApp = (function () {
    'use strict';

    const LEVEL_META = {
        1: { name: 'Lv.1 詞塊重組', desc: '只看羅馬字！可「點擊」自動填入／卸下，也可「拖曳」詞卡到任意空格或互相對調（答對鎖定並顯示漢字）。' },
        2: { name: 'Lv.2 生詞蒸發', desc: '看漢字拼出消失的生詞台羅（打數字如 tai5 會自動轉調號，長按眼睛可偷看）。' },
        3: { name: 'Lv.3 單軌消融', desc: '超過一半的台羅已消失！依漢字與首字母提示補齊台羅。' },
        4: { name: 'Lv.4 全盲重現', desc: '脫離文字提示！可切換「聽音拼寫」或「蓋牌默唸自檢」。' }
    };

    const SCORE_RULES = {
        RETRY_PENALTY: 10,
        TONE_PENALTY: 5,
        PEEK_PENALTY: 15,
        MIN_SCORE: 20
    };

    const RANDOM_QUIZ_COUNT = 10;

    const state = {
        lessonData: null,
        currentLevel: 1,
        quizMode: 'all', // 'all' | 'random10'
        activeTotal: 0,
        queue: [],
        queuePos: 0,
        completedLevels: {},
        levelScores: {},
        sentenceStats: {},
        sentenceScores: {},
        lv4Mode: 'typing',
        audioSlow: false,
        weakWords: {},
        totalMistakes: 0,
        totalPeeks: 0,
        sentencePassed: false,
        peekedThisSentence: false,
        lv1WrongStreak: 0,
        lv1Slots: [],
        lv1Bank: []
    };

    const modalAudio = new Audio();
    let activeAudioUrl = '';
    let activeAudioCtx = null; // { sent, stage, syncRange, hasPositioned, pendingPlay }
    let modalEl = null;
    let activeDrag = null;

    // -----------------------------------------------------
    // 1. 共用工具與評分引擎
    // -----------------------------------------------------
    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatAudioTime(sec) {
        if (isNaN(sec) || sec < 0) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return m + ':' + (s < 10 ? '0' : '') + s;
    }

    function getActiveTotal() {
        if (state.activeTotal > 0) return state.activeTotal;
        return state.lessonData ? state.lessonData.sentences.length : 0;
    }

    function getModeScoreKey(lv) {
        return state.quizMode + '_' + lv;
    }

    function pickRandomIndices(total, count) {
        const arr = [];
        for (let i = 0; i < total; i++) arr.push(i);
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
        return arr.slice(0, Math.min(count, total));
    }

    function buildWordStackHtml(token, isAlt) {
        const classes = ['m-word-stack'];
        if (token.vocab) classes.push('is-vocab');
        if (isAlt) classes.push('is-alt');
        return (
            '<span class="' + classes.join(' ') + '">' +
                '<span class="m-tl">' + escapeHtml(token.tl) + '</span>' +
                '<span class="m-han">' + escapeHtml(token.han) + '</span>' +
            '</span>'
        );
    }

    function recordWeakWord(token) {
        if (!token || !token.han) return;
        const key = token.han + '|' + (token.tl || '');
        state.weakWords[key] = (state.weakWords[key] || 0) + 1;
    }

    function getSentenceStat(sentIdx) {
        if (!state.sentenceStats[sentIdx]) {
            state.sentenceStats[sentIdx] = { retries: 0, toneRetries: 0, peeks: 0 };
        }
        return state.sentenceStats[sentIdx];
    }

    function recordSentencePenalty(sentIdx, type) {
        const stat = getSentenceStat(sentIdx);
        if (type === 'retry') stat.retries++;
        else if (type === 'tone') stat.toneRetries++;
        else if (type === 'peek') stat.peeks++;
    }

    function calculateSentenceScore(stat) {
        const deduction =
            (stat.retries || 0) * SCORE_RULES.RETRY_PENALTY +
            (stat.toneRetries || 0) * SCORE_RULES.TONE_PENALTY +
            (stat.peeks || 0) * SCORE_RULES.PEEK_PENALTY;
        return Math.max(SCORE_RULES.MIN_SCORE, 100 - deduction);
    }

    function getTotalLessonScore() {
        const totalSentences = getActiveTotal();
        if (totalSentences === 0) return 0;
        let sum = 0;
        Object.keys(state.sentenceScores).forEach(function (k) {
            sum += state.sentenceScores[k];
        });
        return Number((sum / totalSentences).toFixed(1));
    }

    function getGradeInfo(score) {
        if (score >= 90) return { letter: 'S', cls: 'grade-s', label: '精熟大師' };
        if (score >= 80) return { letter: 'A', cls: 'grade-a', label: '表現優異' };
        if (score >= 60) return { letter: 'B', cls: 'grade-b', label: '穩定進步' };
        return { letter: 'C', cls: 'grade-c', label: '再接再厲' };
    }

    function finalizeSentenceScore(sentIdx) {
        const stat = getSentenceStat(sentIdx);
        const score = calculateSentenceScore(stat);
        state.sentenceScores[sentIdx] = score;

        const totalLessonScore = getTotalLessonScore();
        state.levelScores[getModeScoreKey(state.currentLevel)] = totalLessonScore;
        renderLevelTabs();

        return {
            score: score,
            stat: stat,
            totalLessonScore: totalLessonScore,
            completedCount: Object.keys(state.sentenceScores).length,
            totalCount: getActiveTotal()
        };
    }

    function buildSentenceScoreHtml(scoreRes) {
        let badgeCls = 'm-sent-score-badge';
        if (scoreRes.score < 60) badgeCls += ' is-low';
        else if (scoreRes.score < 80) badgeCls += ' is-mid';

        const details = [];
        if (scoreRes.stat.retries > 0) details.push('重試 ' + scoreRes.stat.retries + ' 次');
        if (scoreRes.stat.toneRetries > 0) details.push('聲調修正 ' + scoreRes.stat.toneRetries + ' 次');
        if (scoreRes.stat.peeks > 0) details.push('查看提示 ' + scoreRes.stat.peeks + ' 次');

        const detailText = details.length > 0
            ? '（' + details.join('、') + '）'
            : '（一次過關，無查看提示！）';

        let badgeText = '本句得分：' + scoreRes.score + ' 分';
        let totalLabel = '課文總分已累加至';
        if (state.quizMode === 'random10' && scoreRes.totalCount > 0) {
            const perQMax = Number((100 / scoreRes.totalCount).toFixed(1));
            const perQScore = Number((scoreRes.score / scoreRes.totalCount).toFixed(1));
            badgeText = '本題得分：' + perQScore + ' / ' + perQMax + ' 分';
            totalLabel = '測驗總分已累加至';
        }

        return (
            '<div class="m-sent-score-line">' +
                '<span class="' + badgeCls + '"><i class="fas fa-award"></i> ' + badgeText + '</span>' +
                '<span class="m-sent-score-detail">' + detailText + '｜' + totalLabel + ' <strong>' + scoreRes.totalLessonScore + '</strong> / 100</span>' +
            '</div>'
        );
    }

    function updateLiveScoreDisplay(stage, withBump) {
        if (!stage || !state.lessonData) return;
        const total = getActiveTotal();
        const done = Object.keys(state.sentenceScores).length;
        const score = getTotalLessonScore();

        const scoreValEl = stage.querySelector('#m-total-score-val');
        const doneEl = stage.querySelector('#m-done-count');
        const fillEl = stage.querySelector('#m-progress-fill');
        const pillEl = stage.querySelector('#m-score-pill');

        if (scoreValEl) scoreValEl.textContent = score;
        if (doneEl) doneEl.textContent = done;
        if (fillEl && total > 0) fillEl.style.width = Math.round((done / total) * 100) + '%';

        if (pillEl && withBump) {
            pillEl.classList.remove('is-bump');
            void pillEl.offsetWidth;
            pillEl.classList.add('is-bump');
        }
    }

    // -----------------------------------------------------
    // 2. 升級版段落音檔控制（精準時間軸 + 未標記自動估算保底）
    // -----------------------------------------------------
    function computeAudioRange(ctx) {
        if (!ctx || !ctx.sent) return { start: 0, end: 0, isSynced: false };
        if (ctx.syncRange) {
            return { start: ctx.syncRange.start, end: ctx.syncRange.end, isSynced: true };
        }
        const dur = modalAudio.duration;
        if (!dur || isNaN(dur)) return { start: 0, end: 0, isSynced: false };

        const rawStart = (ctx.sent.estStartRatio || 0) * dur;
        const start = ctx.sent.paraSentIndex > 1 ? Math.max(0, rawStart - 0.6) : 0;
        const end = (ctx.sent.estEndRatio || 1) * dur;
        return { start: start, end: end, isSynced: false };
    }

    function refreshAudioUI() {
        if (!activeAudioCtx || !activeAudioCtx.stage) return;
        const stage = activeAudioCtx.stage;
        const dur = modalAudio.duration;
        const cur = modalAudio.currentTime || 0;

        const fillEl = stage.querySelector('#m-audio-fill');
        const rangeEl = stage.querySelector('#m-audio-range');
        const timeEl = stage.querySelector('#m-audio-time');
        const playBtn = stage.querySelector('#m-play-audio');

        if (playBtn) {
            const isPlaying = !modalAudio.paused;
            playBtn.classList.toggle('playing', isPlaying);
            playBtn.innerHTML = isPlaying ? '<i class="fas fa-pause"></i>' : '<i class="fas fa-play"></i>';
        }

        if (dur && !isNaN(dur)) {
            if (fillEl) fillEl.style.width = Math.min(100, (cur / dur) * 100) + '%';
            if (timeEl) timeEl.textContent = formatAudioTime(cur) + ' / ' + formatAudioTime(dur);

            if (rangeEl) {
                const range = computeAudioRange(activeAudioCtx);
                const leftPct = Math.max(0, Math.min(100, (range.start / dur) * 100));
                const rightPct = Math.max(leftPct + 2, Math.min(100, (range.end / dur) * 100));
                rangeEl.style.left = leftPct + '%';
                rangeEl.style.width = (rightPct - leftPct) + '%';
            }
        }
    }

    function stopModalAudio() {
        modalAudio.pause();
        if (activeAudioCtx) {
            activeAudioCtx.pendingPlay = false;
            refreshAudioUI();
        }
    }

    function startSentencePlayback(forceJumpToStart) {
        if (!activeAudioCtx || !activeAudioCtx.sent || !activeAudioCtx.sent.audioSrc) return;
        const ctx = activeAudioCtx;

        if (!modalAudio.duration || isNaN(modalAudio.duration)) {
            ctx.pendingPlay = true;
            modalAudio.load();
            return;
        }

        const range = computeAudioRange(ctx);
        if (
            forceJumpToStart ||
            !ctx.hasPositioned ||
            (range.isSynced && (modalAudio.currentTime < range.start - 0.1 || modalAudio.currentTime >= range.end - 0.1))
        ) {
            modalAudio.currentTime = range.start;
            ctx.hasPositioned = true;
        }

        modalAudio.playbackRate = state.audioSlow ? 0.8 : 1.0;
        modalAudio.play().catch(function () {});
        refreshAudioUI();
    }

    function toggleModalAudio() {
        if (!activeAudioCtx || !activeAudioCtx.sent || !activeAudioCtx.sent.audioSrc) return;
        if (!modalAudio.paused) {
            modalAudio.pause();
            refreshAudioUI();
        } else {
            startSentencePlayback(false);
        }
    }

    modalAudio.addEventListener('loadedmetadata', function () {
        if (!activeAudioCtx) return;
        if (!activeAudioCtx.hasPositioned) {
            const range = computeAudioRange(activeAudioCtx);
            modalAudio.currentTime = range.start;
            activeAudioCtx.hasPositioned = true;
        }
        refreshAudioUI();
        if (activeAudioCtx.pendingPlay) {
            activeAudioCtx.pendingPlay = false;
            startSentencePlayback(true);
        }
    });

    modalAudio.addEventListener('timeupdate', function () {
        if (!activeAudioCtx) return;
        const range = computeAudioRange(activeAudioCtx);
        if (range.isSynced && !modalAudio.paused && modalAudio.currentTime >= range.end) {
            modalAudio.pause();
            modalAudio.currentTime = range.end;
        }
        refreshAudioUI();
    });

    modalAudio.addEventListener('ended', function () {
        if (activeAudioCtx) {
            activeAudioCtx.hasPositioned = false;
            refreshAudioUI();
        }
    });

    // -----------------------------------------------------
    // 3. 自動在有課文的章節底部插入「精熟課文」按鈕
    // -----------------------------------------------------
    function injectLaunchButtons() {
        const lessons = document.querySelectorAll('.lesson-content');
        lessons.forEach(function (lessonEl) {
            if (lessonEl.querySelector('.mastery-entry-wrap')) return;
            const hasParagraph = lessonEl.querySelectorAll('p').length > 0;
            if (!hasParagraph) return;

            const lessonId = lessonEl.id;
            const wrap = document.createElement('div');
            wrap.className = 'mastery-entry-wrap';
            wrap.innerHTML =
                '<button type="button" class="mastery-launch-btn">' +
                    '<i class="fas fa-graduation-cap"></i>' +
                    '<span>精熟課文（課文消失術）</span>' +
                '</button>' +
                '<p class="mastery-entry-hint">Lv.1 詞塊重組 → Lv.2 生詞蒸發 → Lv.3 單軌消融 → Lv.4 全盲重現</p>';

            wrap.querySelector('.mastery-launch-btn').addEventListener('click', function () {
                openLesson(lessonId);
            });

            lessonEl.appendChild(wrap);
        });
    }

    // -----------------------------------------------------
    // 4. 建立全螢幕練習視窗骨架（含上傳成績按鈕）
    // -----------------------------------------------------
    function ensureModal() {
        if (modalEl) return modalEl;

        modalEl = document.createElement('div');
        modalEl.id = 'mastery-modal';
        modalEl.innerHTML =
            '<div class="m-header">' +
                '<div class="m-header-title">' +
                    '<span class="m-header-badge" id="m-lesson-badge"></span>' +
                    '<span id="m-lesson-title"></span>' +
                '</div>' +
                '<div class="m-header-actions">' +
                    '<button type="button" class="m-upload-btn" id="m-open-upload-btn">' +
                        '<i class="fas fa-cloud-upload-alt"></i> 上傳成績' +
                    '</button>' +
                    '<button type="button" class="m-close-btn" id="m-close-btn">' +
                        '<i class="fas fa-times"></i> 返回課文' +
                    '</button>' +
                '</div>' +
            '</div>' +
            '<div class="m-level-tabs" id="m-level-tabs"></div>' +
            '<div class="m-input-notice">輸入羅馬字時，請一律長按🌐切換為英文輸入法(不要使用注音或台語輸入法)</div>' +
            '<div class="m-body">' +
                '<div class="m-stage" id="m-stage"></div>' +
            '</div>';

        document.body.appendChild(modalEl);
        modalEl.querySelector('#m-close-btn').addEventListener('click', closeModal);
        modalEl.querySelector('#m-open-upload-btn').addEventListener('click', function () {
            if (window.MasteryUpload && window.MasteryUpload.open) {
                window.MasteryUpload.open();
            }
        });
        return modalEl;
    }

    function setQuizMode(mode) {
        if (state.quizMode === mode) return;
        const doneCount = Object.keys(state.sentenceScores).length;
        const isFinished = state.queuePos >= state.queue.length;
        if (doneCount > 0 && !isFinished) {
            const targetName = mode === 'random10' ? '隨機 10 題' : '全課練習';
            if (!confirm('切換到「' + targetName + '」會重新抽題並重新計算本關分數，確定要切換嗎？')) {
                return;
            }
        }
        state.quizMode = mode;
        switchLevel(state.currentLevel);
    }

    function renderLevelTabs() {
        const tabsEl = modalEl.querySelector('#m-level-tabs');
        tabsEl.innerHTML = '';

        [1, 2, 3, 4].forEach(function (lv) {
            const modeKey = getModeScoreKey(lv);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'm-lv-tab';
            if (state.currentLevel === lv) btn.classList.add('active');
            if (state.completedLevels[modeKey]) btn.classList.add('completed');

            const icon = state.completedLevels[modeKey]
                ? '<i class="fas fa-check-circle"></i>'
                : '<i class="fas fa-layer-group"></i>';

            const scoreTag = state.levelScores[modeKey] !== undefined
                ? ' <span class="m-tab-score">' + state.levelScores[modeKey] + '分</span>'
                : '';

            btn.innerHTML = icon + ' ' + LEVEL_META[lv].name + scoreTag;
            btn.addEventListener('click', function () {
                switchLevel(lv);
            });
            tabsEl.appendChild(btn);
        });

        // 右側加入「全課練習／隨機 10 題」切換開關
        const modeGroup = document.createElement('div');
        modeGroup.className = 'm-quiz-mode-group';
        modeGroup.innerHTML =
            '<button type="button" class="m-quiz-mode-btn' + (state.quizMode === 'all' ? ' active' : '') + '" data-qmode="all">' +
                '<i class="fas fa-book"></i> 全課練習' +
            '</button>' +
            '<button type="button" class="m-quiz-mode-btn is-random' + (state.quizMode === 'random10' ? ' active' : '') + '" data-qmode="random10">' +
                '<i class="fas fa-random"></i> 隨機 10 題' +
            '</button>';

        modeGroup.querySelectorAll('.m-quiz-mode-btn').forEach(function (mBtn) {
            mBtn.addEventListener('click', function () {
                setQuizMode(mBtn.getAttribute('data-qmode'));
            });
        });

        tabsEl.appendChild(modeGroup);
    }

    // -----------------------------------------------------
    // 5. 開啟 / 關閉 / 切換關卡與升級版狀態列
    // -----------------------------------------------------
    async function openLesson(lessonId) {
        if (typeof window.stopAllAudio === 'function') {
            window.stopAllAudio();
        }
        if (typeof window.loadVocabForLesson === 'function') {
            await window.loadVocabForLesson(lessonId);
        }

        const data = window.MasteryCore.parseLesson(lessonId);
        if (!data) {
            alert('這一課目前還沒有可練習的課文內容喔！');
            return;
        }

        ensureModal();
        state.lessonData = data;
        state.quizMode = 'all';
        state.completedLevels = {};
        state.levelScores = {};
        state.weakWords = {};
        state.lv4Mode = 'typing';

        modalEl.querySelector('#m-lesson-badge').textContent = data.lessonId;
        modalEl.querySelector('#m-lesson-title').textContent = data.title + '｜精熟課文';

        modalEl.classList.add('is-open');
        document.body.style.overflow = 'hidden';

        switchLevel(1);
    }

    function cleanupActiveDrag() {
        if (!activeDrag) return;
        window.removeEventListener('pointermove', handleDragMove);
        window.removeEventListener('pointerup', handleDragEnd);
        window.removeEventListener('pointercancel', handleDragEnd);
        if (activeDrag.ghostEl && activeDrag.ghostEl.parentNode) {
            activeDrag.ghostEl.parentNode.removeChild(activeDrag.ghostEl);
        }
        if (activeDrag.sourceEl) {
            activeDrag.sourceEl.classList.remove('is-dragging-source');
        }
        if (activeDrag.currentTargetEl) {
            activeDrag.currentTargetEl.classList.remove('is-drop-target');
        }
        activeDrag = null;
    }

    function closeModal() {
        cleanupActiveDrag();
        stopModalAudio();
        activeAudioCtx = null;
        if (modalEl) {
            modalEl.classList.remove('is-open');
        }
        document.body.style.overflow = '';
    }

    function switchLevel(lv) {
        cleanupActiveDrag();
        stopModalAudio();
        state.currentLevel = lv;

        const totalAll = state.lessonData.sentences.length;
        if (state.quizMode === 'random10') {
            state.queue = pickRandomIndices(totalAll, RANDOM_QUIZ_COUNT);
        } else {
            state.queue = state.lessonData.sentences.map(function (_, idx) { return idx; });
        }

        state.activeTotal = state.queue.length;
        state.queuePos = 0;
        state.sentenceStats = {};
        state.sentenceScores = {};
        state.levelScores[getModeScoreKey(lv)] = 0;
        state.totalMistakes = 0;
        state.totalPeeks = 0;
        renderLevelTabs();
        renderCurrent();
    }

    function buildStatusBarHtml(sent) {
        const uniqueTotal = getActiveTotal();
        const doneCount = Object.keys(state.sentenceScores).length;
        const queueTotal = state.queue.length;
        const currentNum = Math.min(state.queuePos + 1, queueTotal);
        const pct = uniqueTotal > 0 ? Math.round((doneCount / uniqueTotal) * 100) : 0;
        const liveScore = getTotalLessonScore();

        const isRandom = state.quizMode === 'random10';
        const perQPoints = uniqueTotal > 0 ? Number((100 / uniqueTotal).toFixed(1)) : 10;
        const sentBadgeHtml = isRandom
            ? '<span class="m-sent-badge is-random"><i class="fas fa-random"></i> 隨機 ' + uniqueTotal + ' 題（每題 ' + perQPoints + ' 分）</span>'
            : '<span class="m-sent-badge">本關共 ' + uniqueTotal + ' 句</span>';
        const scoreTitle = isRandom ? '測驗總分：' : '總課文評分：';

        let audioBarHtml = '';
        if (sent && sent.audioSrc) {
            const syncRange = window.MasteryCore.getAudioSyncRange(state.lessonData.lessonId, sent.id);
            const isSynced = !!syncRange;
            const partInfo = sent.paraSentTotal > 1
                ? '第 ' + sent.paraNum + ' 段（第 ' + sent.paraSentIndex + '/' + sent.paraSentTotal + ' 句）'
                : '第 ' + sent.paraNum + ' 段';
            const modeTag = isSynced ? partInfo + ' · 精準區段' : partInfo + ' · 黃區為約略位置';

            audioBarHtml =
                '<div class="m-audio-bar">' +
                    '<div class="m-audio-controls">' +
                        '<button type="button" class="m-audio-btn" id="m-play-audio" title="播放／暫停本句">' +
                            '<i class="fas fa-play"></i>' +
                        '</button>' +
                        '<button type="button" class="m-audio-sm-btn" id="m-audio-jump" title="跳回本句開頭重播">' +
                            '<i class="fas fa-step-backward"></i> 回本句' +
                        '</button>' +
                        '<button type="button" class="m-audio-sm-btn" id="m-audio-rew" title="倒轉 3 秒">-3s</button>' +
                        '<button type="button" class="m-audio-sm-btn' + (state.audioSlow ? ' is-active' : '') + '" id="m-audio-speed" title="切換 0.8 倍慢速">0.8x</button>' +
                    '</div>' +
                    '<div class="m-audio-track-wrap">' +
                        '<div class="m-audio-track" id="m-audio-track" title="點擊進度條可自由跳轉">' +
                            '<div class="m-audio-range' + (isSynced ? ' is-synced' : '') + '" id="m-audio-range"></div>' +
                            '<div class="m-audio-fill" id="m-audio-fill"></div>' +
                        '</div>' +
                        '<span class="m-audio-time" id="m-audio-time">0:00 / 0:00</span>' +
                    '</div>' +
                    '<span class="m-audio-tag' + (isSynced ? ' is-synced' : '') + '">' + modeTag + '</span>' +
                '</div>';
        }

        return (
            '<div class="m-status-bar">' +
                '<div class="m-progress-info">' +
                    sentBadgeHtml +
                    '<span>第 ' + currentNum + ' 題（已完成 <span id="m-done-count">' + doneCount + '</span>/' + uniqueTotal + '）</span>' +
                    '<div class="m-progress-track">' +
                        '<div class="m-progress-fill" id="m-progress-fill" style="width:' + pct + '%"></div>' +
                    '</div>' +
                '</div>' +
                '<div class="m-score-pill" id="m-score-pill" title="隨每題完成持續累加至滿分 100">' +
                    '<i class="fas fa-star"></i>' +
                    '<span>' + scoreTitle + '<strong id="m-total-score-val">' + liveScore + '</strong> / 100</span>' +
                '</div>' +
            '</div>' +
            audioBarHtml
        );
    }

    function bindStatusBarAudio(stage, sent) {
        if (!sent || !sent.audioSrc) {
            activeAudioCtx = null;
            return;
        }

        const syncRange = window.MasteryCore.getAudioSyncRange(state.lessonData.lessonId, sent.id);
        activeAudioCtx = {
            sent: sent,
            stage: stage,
            syncRange: syncRange,
            hasPositioned: false,
            pendingPlay: false
        };

        if (activeAudioUrl !== sent.audioSrc) {
            modalAudio.pause();
            modalAudio.src = sent.audioSrc;
            modalAudio.preload = 'metadata';
            activeAudioUrl = sent.audioSrc;
        } else if (modalAudio.duration && !isNaN(modalAudio.duration)) {
            modalAudio.pause();
            const range = computeAudioRange(activeAudioCtx);
            modalAudio.currentTime = range.start;
            activeAudioCtx.hasPositioned = true;
            refreshAudioUI();
        }

        const playBtn = stage.querySelector('#m-play-audio');
        const jumpBtn = stage.querySelector('#m-audio-jump');
        const rewBtn = stage.querySelector('#m-audio-rew');
        const speedBtn = stage.querySelector('#m-audio-speed');
        const trackEl = stage.querySelector('#m-audio-track');

        if (playBtn) {
            playBtn.addEventListener('click', toggleModalAudio);
        }
        if (jumpBtn) {
            jumpBtn.addEventListener('click', function () {
                startSentencePlayback(true);
            });
        }
        if (rewBtn) {
            rewBtn.addEventListener('click', function () {
                if (!modalAudio.duration || isNaN(modalAudio.duration)) return;
                modalAudio.currentTime = Math.max(0, modalAudio.currentTime - 3);
                activeAudioCtx.hasPositioned = true;
                refreshAudioUI();
            });
        }
        if (speedBtn) {
            speedBtn.addEventListener('click', function () {
                state.audioSlow = !state.audioSlow;
                modalAudio.playbackRate = state.audioSlow ? 0.8 : 1.0;
                speedBtn.classList.toggle('is-active', state.audioSlow);
            });
        }
        if (trackEl) {
            trackEl.addEventListener('pointerdown', function (e) {
                if (!modalAudio.duration || isNaN(modalAudio.duration)) return;
                const rect = trackEl.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                modalAudio.currentTime = ratio * modalAudio.duration;
                activeAudioCtx.hasPositioned = true;
                refreshAudioUI();
            });
        }
    }

    function renderCurrent() {
        cleanupActiveDrag();
        stopModalAudio();
        const stage = modalEl.querySelector('#m-stage');
        state.sentencePassed = false;
        state.peekedThisSentence = false;

        if (state.queuePos >= state.queue.length) {
            activeAudioCtx = null;
            const modeKey = getModeScoreKey(state.currentLevel);
            state.completedLevels[modeKey] = true;
            state.levelScores[modeKey] = getTotalLessonScore();
            renderLevelTabs();
            if (window.MasteryLevels && window.MasteryLevels.renderComplete) {
                window.MasteryLevels.renderComplete(publicApi, stage);
            }
            return;
        }

        const sentIdx = state.queue[state.queuePos];
        const sent = state.lessonData.sentences[sentIdx];

        if (state.currentLevel === 1) {
            renderLv1(stage, sent);
        } else if (state.currentLevel === 4 && state.lv4Mode === 'flip') {
            window.MasteryLevels.renderLv4Flip(publicApi, stage, sent);
        } else {
            window.MasteryLevels.renderBlankLevel(publicApi, stage, sent, state.currentLevel);
        }
    }

    function requeueCurrentSentence() {
        const currentSentIdx = state.queue[state.queuePos];
        const remaining = state.queue.slice(state.queuePos + 1);
        if (remaining.indexOf(currentSentIdx) === -1) {
            state.queue.push(currentSentIdx);
        }
    }

    function goNextSentence() {
        state.queuePos++;
        renderCurrent();
    }

    // -----------------------------------------------------
    // 6. Lv.1 詞塊重組（拖曳＋點擊雙模式、純羅馬字、前句脈絡）
    // -----------------------------------------------------
    function buildTailoOnlyHtml(token, isAlt) {
        const classes = ['m-word-stack', 'm-tl-only'];
        if (token.vocab) classes.push('is-vocab');
        if (isAlt) classes.push('is-alt');
        return (
            '<span class="' + classes.join(' ') + '">' +
                '<span class="m-tl">' + escapeHtml(token.tl) + '</span>' +
            '</span>'
        );
    }

    function buildLv1PrevContextHtml(sent) {
        if (!sent || sent.paraSentTotal <= 1) return '';
        if (sent.prevSentence) {
            return (
                '<div class="m-prev-context">' +
                    '<span class="m-prev-tag">第 ' + sent.paraNum + ' 段 第 ' + sent.paraSentIndex + '/' + sent.paraSentTotal + ' 句 · 上一句</span>' +
                    '<span class="m-prev-text">' + escapeHtml(sent.prevSentence.han) + '</span>' +
                    '<span class="m-prev-tl">（' + escapeHtml(sent.prevSentence.tl) + '）</span>' +
                '</div>'
            );
        }
        return (
            '<div class="m-prev-context">' +
                '<span class="m-prev-tag">第 ' + sent.paraNum + ' 段 第 1/' + sent.paraSentTotal + ' 句</span>' +
                '<span class="m-prev-text">這是本段第 1 句，音檔從開頭播就是這一句喔！</span>' +
            '</div>'
        );
    }

    function initLv1Sentence(sent) {
        state.lv1WrongStreak = 0;
        const wordItems = [];
        sent.tokens.forEach(function (tk, idx) {
            if (tk.type === 'word') {
                wordItems.push({ origIdx: idx, token: tk, used: false });
            }
        });
        state.lv1Bank = window.MasteryCore.shuffleCards(wordItems);
        state.lv1Slots = wordItems.map(function (item) {
            return {
                targetIdx: item.origIdx,
                placedBankIdx: null,
                isCorrect: false,
                isWrong: false
            };
        });
    }

    function startLv1PointerInteraction(e, opts) {
        if (state.sentencePassed) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        cleanupActiveDrag();

        activeDrag = {
            sourceType: opts.sourceType,
            bankIdx: opts.bankIdx,
            slotIdx: opts.slotIdx,
            token: opts.token,
            sourceEl: opts.sourceEl,
            stage: opts.stage,
            sent: opts.sent,
            startX: e.clientX,
            startY: e.clientY,
            isDragging: false,
            ghostEl: null,
            currentTargetEl: null
        };

        window.addEventListener('pointermove', handleDragMove, { passive: false });
        window.addEventListener('pointerup', handleDragEnd);
        window.addEventListener('pointercancel', handleDragEnd);
    }

    function findDropTarget(x, y, sourceType) {
        const el = document.elementFromPoint(x, y);
        if (!el) return null;
        const slotEl = el.closest('.m-slot:not(.is-correct)');
        if (slotEl) return slotEl;
        if (sourceType === 'slot') {
            const bankEl = el.closest('.m-word-bank');
            if (bankEl) return bankEl;
        }
        return null;
    }

    function handleDragMove(e) {
        if (!activeDrag) return;
        const dx = e.clientX - activeDrag.startX;
        const dy = e.clientY - activeDrag.startY;

        if (!activeDrag.isDragging && Math.hypot(dx, dy) >= 8) {
            activeDrag.isDragging = true;
            if (activeDrag.sourceEl) {
                activeDrag.sourceEl.classList.add('is-dragging-source');
            }
            const ghost = document.createElement('div');
            ghost.className = 'm-drag-ghost';
            ghost.textContent = activeDrag.token.tl;
            document.body.appendChild(ghost);
            activeDrag.ghostEl = ghost;
        }

        if (activeDrag.isDragging) {
            e.preventDefault();
            activeDrag.ghostEl.style.left = e.clientX + 'px';
            activeDrag.ghostEl.style.top = e.clientY + 'px';

            const target = findDropTarget(e.clientX, e.clientY, activeDrag.sourceType);
            if (activeDrag.currentTargetEl !== target) {
                if (activeDrag.currentTargetEl) {
                    activeDrag.currentTargetEl.classList.remove('is-drop-target');
                }
                if (target) {
                    target.classList.add('is-drop-target');
                }
                activeDrag.currentTargetEl = target;
            }
        }
    }

    function handleDragEnd(e) {
        if (!activeDrag) return;
        const drag = activeDrag;
        const isCancel = e.type === 'pointercancel';
        cleanupActiveDrag();
        if (isCancel) return;

        const feedback = drag.stage.querySelector('#m-feedback');
        let changed = false;

        if (!drag.isDragging) {
            if (drag.sourceType === 'bank') {
                const emptyIdx = state.lv1Slots.findIndex(function (s) {
                    return s.placedBankIdx === null;
                });
                if (emptyIdx !== -1) {
                    state.lv1Bank[drag.bankIdx].used = true;
                    state.lv1Slots[emptyIdx].placedBankIdx = drag.bankIdx;
                    state.lv1Slots[emptyIdx].isWrong = false;
                    changed = true;
                }
            } else if (drag.sourceType === 'slot') {
                const slotObj = state.lv1Slots[drag.slotIdx];
                if (slotObj && slotObj.placedBankIdx !== null && !slotObj.isCorrect) {
                    state.lv1Bank[slotObj.placedBankIdx].used = false;
                    slotObj.placedBankIdx = null;
                    slotObj.isWrong = false;
                    changed = true;
                }
            }
        } else {
            const el = document.elementFromPoint(e.clientX, e.clientY);
            const targetSlotEl = el ? el.closest('.m-slot:not(.is-correct)') : null;
            const inAnswerZone = el ? !!el.closest('.m-answer-zone') : false;

            if (targetSlotEl) {
                const targetSlotIdx = Number(targetSlotEl.dataset.slotIdx);
                const targetSlot = state.lv1Slots[targetSlotIdx];

                if (drag.sourceType === 'bank') {
                    if (targetSlot.placedBankIdx !== null) {
                        state.lv1Bank[targetSlot.placedBankIdx].used = false;
                    }
                    state.lv1Bank[drag.bankIdx].used = true;
                    targetSlot.placedBankIdx = drag.bankIdx;
                    targetSlot.isWrong = false;
                    changed = true;
                } else if (drag.sourceType === 'slot' && targetSlotIdx !== drag.slotIdx) {
                    const fromSlot = state.lv1Slots[drag.slotIdx];
                    const tempBankIdx = targetSlot.placedBankIdx;
                    targetSlot.placedBankIdx = fromSlot.placedBankIdx;
                    fromSlot.placedBankIdx = tempBankIdx;
                    targetSlot.isWrong = false;
                    fromSlot.isWrong = false;
                    changed = true;
                }
            } else if (drag.sourceType === 'slot' && !inAnswerZone) {
                const fromSlot = state.lv1Slots[drag.slotIdx];
                if (fromSlot && fromSlot.placedBankIdx !== null && !fromSlot.isCorrect) {
                    state.lv1Bank[fromSlot.placedBankIdx].used = false;
                    fromSlot.placedBankIdx = null;
                    fromSlot.isWrong = false;
                    changed = true;
                }
            }
        }

        if (changed) {
            if (feedback) {
                feedback.className = 'm-feedback';
                feedback.textContent = '';
            }
            drawLv1Board(drag.stage, drag.sent);
        }
    }

    function renderLv1(stage, sent, keepState) {
        if (!keepState) {
            initLv1Sentence(sent);
        }

        stage.innerHTML =
            buildStatusBarHtml(sent) +
            '<div class="m-instruction">' +
                '<span><i class="fas fa-hand-pointer"></i> ' + LEVEL_META[1].desc + '</span>' +
            '</div>' +
            buildLv1PrevContextHtml(sent) +
            '<div class="m-answer-zone" id="m-lv1-zone"></div>' +
            '<div class="m-word-bank" id="m-lv1-bank"></div>' +
            '<div class="m-feedback" id="m-feedback"></div>' +
            '<div class="m-actions" id="m-actions"></div>';

        bindStatusBarAudio(stage, sent);
        drawLv1Board(stage, sent);
    }

    function drawLv1Board(stage, sent) {
        const zone = stage.querySelector('#m-lv1-zone');
        const bank = stage.querySelector('#m-lv1-bank');
        const actions = stage.querySelector('#m-actions');
        const feedback = stage.querySelector('#m-feedback');

        zone.innerHTML = '';
        zone.classList.toggle('is-success', state.sentencePassed);

        const nextEmptySlotIdx = state.lv1Slots.findIndex(function (s) {
            return s.placedBankIdx === null;
        });

        let slotCursor = 0;
        sent.tokens.forEach(function (tk) {
            if (tk.type === 'punct') {
                const pSpan = document.createElement('span');
                pSpan.className = 'm-punct';
                pSpan.textContent = tk.text;
                zone.appendChild(pSpan);
                return;
            }

            const mySlotIdx = slotCursor++;
            const slotObj = state.lv1Slots[mySlotIdx];
            const slotEl = document.createElement('div');
            slotEl.className = 'm-slot';
            slotEl.dataset.slotIdx = mySlotIdx;

            if (slotObj.placedBankIdx !== null) {
                const bankItem = state.lv1Bank[slotObj.placedBankIdx];
                if (slotObj.isCorrect || state.sentencePassed) {
                    const targetToken = sent.tokens[slotObj.targetIdx];
                    slotEl.classList.add('is-filled', 'is-correct');
                    slotEl.innerHTML = buildWordStackHtml(targetToken, mySlotIdx % 2 === 1);
                } else {
                    slotEl.classList.add('is-filled');
                    if (slotObj.isWrong) slotEl.classList.add('is-wrong');
                    slotEl.innerHTML = buildTailoOnlyHtml(bankItem.token, mySlotIdx % 2 === 1);
                    slotEl.addEventListener('pointerdown', function (e) {
                        startLv1PointerInteraction(e, {
                            sourceType: 'slot',
                            slotIdx: mySlotIdx,
                            bankIdx: slotObj.placedBankIdx,
                            token: bankItem.token,
                            sourceEl: slotEl,
                            stage: stage,
                            sent: sent
                        });
                    });
                }
            } else if (mySlotIdx === nextEmptySlotIdx && !state.sentencePassed) {
                slotEl.classList.add('is-next');
            }

            zone.appendChild(slotEl);
        });

        bank.innerHTML = '';
        state.lv1Bank.forEach(function (item, bIdx) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className =
                'm-chip m-chip-tl-only' +
                (item.token.vocab ? ' is-vocab' : '') +
                (item.used ? ' used' : '');
            chip.innerHTML = '<span class="m-tl">' + escapeHtml(item.token.tl) + '</span>';

            if (!item.used && !state.sentencePassed) {
                chip.addEventListener('pointerdown', function (e) {
                    startLv1PointerInteraction(e, {
                        sourceType: 'bank',
                        bankIdx: bIdx,
                        slotIdx: null,
                        token: item.token,
                        sourceEl: chip,
                        stage: stage,
                        sent: sent
                    });
                });
            }
            bank.appendChild(chip);
        });

        actions.innerHTML = '';
        if (state.sentencePassed) {
            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = 'm-btn m-btn-success';
            nextBtn.innerHTML = '下一句 <i class="fas fa-arrow-right"></i>';
            nextBtn.addEventListener('click', goNextSentence);
            actions.appendChild(nextBtn);
            return;
        }

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'm-btn m-btn-secondary';
        resetBtn.innerHTML = '<i class="fas fa-undo"></i> 重排未答對';
        resetBtn.addEventListener('click', function () {
            state.lv1Slots.forEach(function (s) {
                if (!s.isCorrect && s.placedBankIdx !== null) {
                    state.lv1Bank[s.placedBankIdx].used = false;
                    s.placedBankIdx = null;
                    s.isWrong = false;
                }
            });
            feedback.className = 'm-feedback';
            feedback.textContent = '';
            drawLv1Board(stage, sent);
        });

        const checkBtn = document.createElement('button');
        checkBtn.type = 'button';
        checkBtn.className = 'm-btn m-btn-primary';
        checkBtn.innerHTML = '<i class="fas fa-check"></i> 檢查順序';
        checkBtn.addEventListener('click', function () {
            checkLv1Answer(stage, sent, checkBtn);
        });

        actions.appendChild(resetBtn);
        actions.appendChild(checkBtn);
    }

    function checkLv1Answer(stage, sent, checkBtn) {
        const feedback = stage.querySelector('#m-feedback');
        const hasEmpty = state.lv1Slots.some(function (s) { return s.placedBankIdx === null; });
        if (hasEmpty) {
            feedback.className = 'm-feedback warn';
            feedback.textContent = '還有空格沒放滿喔，請把詞卡都放上去再檢查！';
            return;
        }

        const sentIdx = state.queue[state.queuePos];
        let wrongCount = 0;

        state.lv1Slots.forEach(function (slotObj) {
            if (slotObj.isCorrect) return;
            const targetToken = sent.tokens[slotObj.targetIdx];
            const placedToken = state.lv1Bank[slotObj.placedBankIdx].token;

            const isMatch = placedToken.tl === targetToken.tl;
            if (isMatch) {
                slotObj.isCorrect = true;
                slotObj.isWrong = false;
            } else {
                slotObj.isWrong = true;
                wrongCount++;
                recordWeakWord(targetToken);
            }
        });

        if (wrongCount === 0) {
            state.sentencePassed = true;
            const scoreRes = finalizeSentenceScore(sentIdx);
            feedback.className = 'm-feedback ok';
            feedback.innerHTML =
                '<div>太棒了！順序完全正確，漢字已全部揭曉！</div>' +
                buildSentenceScoreHtml(scoreRes);
            drawLv1Board(stage, sent);
            updateLiveScoreDisplay(stage, true);
        } else {
            state.totalMistakes++;
            state.lv1WrongStreak++;
            recordSentencePenalty(sentIdx, 'retry');
            drawLv1Board(stage, sent);

            if (state.lv1WrongStreak >= 2) {
                if (checkBtn) checkBtn.disabled = true;
                feedback.className = 'm-feedback err';
                feedback.textContent = '連續錯 2 次囉！卡片已重新洗牌，再仔細看一次語序！';
                setTimeout(function () {
                    initLv1Sentence(sent);
                    drawLv1Board(stage, sent);
                }, 900);
            } else {
                feedback.className = 'm-feedback err';
                feedback.textContent = '答對的詞塊已顯示漢字並鎖定！還有 ' + wrongCount + ' 個紅框位置不對，可點擊退回或直接拖曳對調。';
            }
        }
    }

    // -----------------------------------------------------
    // 7. 匯出介面給下段 Lv.2~Lv.4 與成績上傳模組使用
    // -----------------------------------------------------
    const publicApi = {
        state: state,
        LEVEL_META: LEVEL_META,
        escapeHtml: escapeHtml,
        getActiveTotal: getActiveTotal,
        buildWordStackHtml: buildWordStackHtml,
        buildStatusBarHtml: buildStatusBarHtml,
        bindStatusBarAudio: bindStatusBarAudio,
        recordWeakWord: recordWeakWord,
        recordSentencePenalty: recordSentencePenalty,
        finalizeSentenceScore: finalizeSentenceScore,
        buildSentenceScoreHtml: buildSentenceScoreHtml,
        updateLiveScoreDisplay: updateLiveScoreDisplay,
        getTotalLessonScore: getTotalLessonScore,
        getGradeInfo: getGradeInfo,
        requeueCurrentSentence: requeueCurrentSentence,
        goNextSentence: goNextSentence,
        switchLevel: switchLevel,
        renderCurrent: renderCurrent,
        closeModal: closeModal,
        toggleModalAudio: toggleModalAudio,
        init: function () {
            injectLaunchButtons();
        }
    };

    return publicApi;
})();
/* =========================================================
   台語課文系統 - 精熟課文模組 (mastery.js - 末段)
   包含：Lv.2 生詞蒸發、Lv.3 單軌消融、Lv.4 全盲重現（拼寫／蓋牌）、
        平板台羅快捷鍵盤、長按偷看 1.5 秒、通關結算與自動啟動
   ========================================================= */
window.MasteryLevels = (function () {
    'use strict';

    let lastFocusedInput = null;

    // -----------------------------------------------------
    // 1. 決定本句要挖空的詞塊索引
    // -----------------------------------------------------
    function pickBlankIndices(tokens, level) {
        const trainableIndices = [];
        const vocabIndices = [];

        tokens.forEach(function (tk, idx) {
            if (tk.type === 'word' && tk.trainable) {
                trainableIndices.push(idx);
                if (tk.vocab) vocabIndices.push(idx);
            }
        });

        const blankSet = new Set();
        if (trainableIndices.length === 0) return blankSet;

        // Lv.4 聽音拼寫：全句可測詞塊皆挖空
        if (level === 4) {
            trainableIndices.forEach(function (i) { blankSet.add(i); });
            return blankSet;
        }

        // Lv.2 生詞蒸發：優先專挖試算表標記的重點詞語
        if (level === 2) {
            if (vocabIndices.length > 0) {
                vocabIndices.forEach(function (i) { blankSet.add(i); });
                return blankSet;
            }
            const fallbackCount = Math.max(1, Math.min(4, Math.round(trainableIndices.length * 0.35)));
            const sorted = trainableIndices.slice().sort(function (a, b) {
                return tokens[b].tl.length - tokens[a].tl.length;
            });
            sorted.slice(0, fallbackCount).forEach(function (i) { blankSet.add(i); });
            return blankSet;
        }

        // Lv.3 單軌消融：隱藏約 60% 台羅（重點詞優先，其餘依詞長補齊）
        const targetCount = Math.max(
            Math.min(2, trainableIndices.length),
            Math.round(trainableIndices.length * 0.6)
        );
        vocabIndices.forEach(function (i) { blankSet.add(i); });

        const others = trainableIndices
            .filter(function (i) { return !blankSet.has(i); })
            .sort(function (a, b) {
                return tokens[b].tl.length - tokens[a].tl.length;
            });

        for (let k = 0; k < others.length && blankSet.size < targetCount; k++) {
            blankSet.add(others[k]);
        }
        return blankSet;
    }

    // -----------------------------------------------------
    // 2. 輸入框即時數字轉調號 + 1~9 聲 SVG 平板快捷鍵工具列
    // -----------------------------------------------------
    function applyConversionWithCursor(inputEl) {
        const val = inputEl.value;
        const start = inputEl.selectionStart || 0;
        const convertedAll = window.MasteryCore.convertNumbersToTailo(val);
        if (convertedAll !== val) {
            const convertedBefore = window.MasteryCore.convertNumbersToTailo(val.slice(0, start));
            inputEl.value = convertedAll;
            const newPos = convertedBefore.length;
            inputEl.setSelectionRange(newPos, newPos);
        }
    }

    function insertIntoActiveInput(textToInsert, isBackspace) {
        const el = lastFocusedInput;
        if (!el || el.disabled) return;

        el.focus();
        const start = el.selectionStart !== null ? el.selectionStart : el.value.length;
        const end = el.selectionEnd !== null ? el.selectionEnd : el.value.length;

        if (isBackspace) {
            if (start !== end) {
                el.value = el.value.slice(0, start) + el.value.slice(end);
                el.setSelectionRange(start, start);
            } else if (start > 0) {
                el.value = el.value.slice(0, start - 1) + el.value.slice(end);
                el.setSelectionRange(start - 1, start - 1);
            }
        } else {
            el.value = el.value.slice(0, start) + textToInsert + el.value.slice(end);
            const nextPos = start + textToInsert.length;
            el.setSelectionRange(nextPos, nextPos);
            applyConversionWithCursor(el);
        }

        el.classList.remove('is-wrong', 'is-almost');
    }

    function buildToneSvg(tone) {
        // 4 聲與 8 聲（入聲 ptkh 四格）
        if (tone === '4' || tone === '8') {
            const mark8 = tone === '8'
                ? '<line x1="6.5" y1="3.5" x2="6.5" y2="10.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
                : '';
            return (
                '<div class="m-checked-tone-group">' +
                    '<svg class="m-tone-svg-unified" viewBox="0 0 13 25" aria-hidden="true">' +
                        mark8 +
                        '<circle cx="6.5" cy="18" r="4.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2,1.6"/>' +
                    '</svg>' +
                    '<div class="m-checked-tone-grid"><span>p</span><span>t</span><span>k</span><span>h</span></div>' +
                '</div>'
            );
        }

        // 其餘聲調符號（1, 2, 3, 5, 6, 7, 9）
        const marks = {
            '1': '',
            '2': '<line x1="7" y1="10.5" x2="11.5" y2="4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
            '3': '<line x1="11" y1="10.5" x2="6.5" y2="4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
            '5': '<polyline points="5.5,10.5 9,5 12.5,10.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
            '6': '<polyline points="5.5,5.5 9,10.5 12.5,5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
            '7': '<line x1="4.5" y1="7.5" x2="13.5" y2="7.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
            '9': '<line x1="5" y1="10.5" x2="8.5" y2="4.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>' +
                 '<line x1="9.5" y1="10.5" x2="13" y2="4.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>'
        };

        return (
            '<svg class="m-tone-svg-unified" viewBox="0 0 18 25" aria-hidden="true">' +
                (marks[tone] || '') +
                '<circle cx="9" cy="18" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2,1.6"/>' +
            '</svg>'
        );
    }

    function buildToneBarHtml() {
        const tones = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
        const toneBtns = tones.map(function (t) {
            const isDisabled = t === '6';
            const cls = isDisabled ? 'm-key m-disabled-key' : 'm-key m-active-key';
            return (
                '<button type="button" class="' + cls + '" data-key="' + t + '" title="第 ' + t + ' 聲">' +
                    '<span class="m-tone-num">' + t + '</span>' +
                    '<span class="m-tone-symbol">' + buildToneSvg(t) + '</span>' +
                '</button>'
            );
        }).join('');

        const helperKeys = [
            { label: '-（連字號）', val: '-' },
            { label: '--（輕聲）', val: '--' },
            { label: 'nn（鼻化）', val: 'nn' },
            { label: 'oo', val: 'oo' }
        ];
        const helperBtns = helperKeys.map(function (k) {
            return '<button type="button" class="m-key m-helper-key" data-key="' + k.val + '">' + k.label + '</button>';
        }).join('');

        return (
            '<div class="m-tone-bar" id="m-tone-bar">' +
                '<div class="m-kb-row">' +
                    '<div class="m-tone-keys-group">' + toneBtns + '</div>' +
                    '<button type="button" class="m-key m-del-key" data-key="BACKSPACE" title="退格刪除">' +
                        '<i class="fas fa-backspace"></i>' +
                    '</button>' +
                '</div>' +
                '<div class="m-kb-row m-kb-helpers">' + helperBtns + '</div>' +
            '</div>'
        );
    }

    function bindToneBar(stage) {
        const bar = stage.querySelector('#m-tone-bar');
        if (!bar) return;
        bar.querySelectorAll('.m-key').forEach(function (btn) {
            if (btn.classList.contains('m-disabled-key')) return;
            btn.addEventListener('pointerdown', function (e) {
                e.preventDefault();
                const key = btn.getAttribute('data-key');
                if (key === 'BACKSPACE') {
                    insertIntoActiveInput('', true);
                } else {
                    insertIntoActiveInput(key, false);
                }
            });
        });
    }

    // -----------------------------------------------------
    // 3. Lv.2 / Lv.3 / Lv.4（聽音拼寫）共用渲染與評分
    // -----------------------------------------------------
    function buildLv4ModeSwitchHtml(activeMode) {
        return (
            '<div class="m-mode-switch">' +
                '<button type="button" class="m-mode-btn' + (activeMode === 'typing' ? ' active' : '') + '" data-mode="typing">' +
                    '<i class="fas fa-keyboard"></i> 聽音拼寫' +
                '</button>' +
                '<button type="button" class="m-mode-btn' + (activeMode === 'flip' ? ' active' : '') + '" data-mode="flip">' +
                    '<i class="fas fa-clone"></i> 蓋牌自檢' +
                '</button>' +
            '</div>'
        );
    }

    function bindLv4Switch(api, stage) {
        stage.querySelectorAll('.m-mode-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const mode = btn.getAttribute('data-mode');
                if (api.state.lv4Mode !== mode) {
                    api.state.lv4Mode = mode;
                    api.renderCurrent();
                }
            });
        });
    }

    function renderBlankLevel(api, stage, sent, level) {
        const sentIdx = api.state.queue[api.state.queuePos];
        const blankSet = pickBlankIndices(sent.tokens, level);
        const modeSwitchHtml = level === 4 ? buildLv4ModeSwitchHtml('typing') : '';

        stage.innerHTML =
            api.buildStatusBarHtml(sent) +
            '<div class="m-instruction">' +
                '<span><i class="fas fa-pen"></i> ' + api.LEVEL_META[level].desc + '</span>' +
                modeSwitchHtml +
            '</div>' +
            '<div class="m-sentence-flow" id="m-sentence-flow"></div>' +
            buildToneBarHtml() +
            '<div class="m-feedback" id="m-feedback"></div>' +
            '<div class="m-actions" id="m-actions"></div>';

        api.bindStatusBarAudio(stage, sent);
        if (level === 4) bindLv4Switch(api, stage);

        const flow = stage.querySelector('#m-sentence-flow');
        const blankEntries = [];
        let wordVisualIdx = 0;

        sent.tokens.forEach(function (tk, idx) {
            if (tk.type === 'punct') {
                const pSpan = document.createElement('span');
                pSpan.className = 'm-punct';
                pSpan.textContent = tk.text;
                flow.appendChild(pSpan);
                return;
            }

            const isAlt = wordVisualIdx % 2 === 1;
            wordVisualIdx++;

            if (!blankSet.has(idx)) {
                const holder = document.createElement('span');
                holder.innerHTML = api.buildWordStackHtml(tk, isAlt);
                flow.appendChild(holder.firstChild);
                return;
            }

            const wrap = document.createElement('div');
            wrap.className = 'm-blank-wrap';

            const clue = document.createElement('span');
            if (level === 4) {
                const sylCount = tk.tl.split(/-+/).filter(Boolean).length;
                clue.className = 'm-blank-clue is-blind';
                clue.textContent = sylCount + ' 音節';
            } else {
                clue.className = 'm-blank-clue' + (tk.vocab ? '' : ' no-bg');
                clue.textContent = tk.han;
            }

            const inputRow = document.createElement('div');
            inputRow.className = 'm-blank-input-row';

            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'm-blank-input';
            input.autocomplete = 'off';
            input.autocapitalize = 'none';
            input.spellcheck = false;
            input.style.width = Math.max(96, Math.min(230, tk.tl.length * 13 + 26)) + 'px';

            if (level === 3) {
                input.placeholder = window.MasteryCore.makeSyllableHint(tk.tl);
            } else if (level === 4) {
                input.placeholder = '聽音輸入台羅';
            } else {
                input.placeholder = '輸入台羅';
            }

            input.addEventListener('focus', function () {
                lastFocusedInput = input;
            });

            input.addEventListener('input', function (e) {
                if (e.isComposing) return;
                applyConversionWithCursor(input);
                input.classList.remove('is-wrong', 'is-almost');
            });

            input.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const nextPending = blankEntries.find(function (entry) {
                        return entry.input !== input && !entry.input.disabled && !entry.input.classList.contains('is-correct');
                    });
                    if (nextPending) {
                        nextPending.input.focus();
                    } else {
                        checkBlankAnswers(api, stage, blankEntries, sentIdx);
                    }
                }
            });

            // 長按偷看按鈕（1.5 秒自動收回，並計入查看提示扣分）
            const peekBtn = document.createElement('button');
            peekBtn.type = 'button';
            peekBtn.className = 'm-peek-btn';
            peekBtn.title = api.state.quizMode === 'random10'
            ? '長按偷看答案 1.5 秒（-1.5 分）'
            : '長按偷看答案 1.5 秒（-15 分）';
            peekBtn.innerHTML = '<i class="fas fa-eye"></i>';

            let peekTimer = null;
            let popupEl = null;

            function hidePeek() {
                if (peekTimer) {
                    clearTimeout(peekTimer);
                    peekTimer = null;
                }
                peekBtn.classList.remove('peeking');
                if (popupEl && popupEl.parentNode) {
                    popupEl.parentNode.removeChild(popupEl);
                }
                popupEl = null;
            }

            peekBtn.addEventListener('pointerdown', function (e) {
                e.preventDefault();
                if (api.state.sentencePassed) return;
                hidePeek();

                peekBtn.classList.add('peeking');
                popupEl = document.createElement('div');
                popupEl.className = 'm-peek-popup';
                popupEl.textContent = level === 4 ? (tk.han + '｜' + tk.tl) : tk.tl;
                wrap.appendChild(popupEl);

                if (!input.dataset.peeked) {
                    input.dataset.peeked = 'true';
                    input.classList.add('is-peeked');
                    api.state.totalPeeks++;
                    api.recordWeakWord(tk);
                    api.recordSentencePenalty(sentIdx, 'peek');
                }
                api.state.peekedThisSentence = true;

                peekTimer = setTimeout(hidePeek, 1500);
            });

            ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (evtName) {
                peekBtn.addEventListener(evtName, hidePeek);
            });

            inputRow.appendChild(input);
            inputRow.appendChild(peekBtn);
            wrap.appendChild(clue);
            wrap.appendChild(inputRow);
            flow.appendChild(wrap);

            blankEntries.push({ token: tk, input: input, clue: clue });
        });

        bindToneBar(stage);

        if (blankEntries.length > 0) {
            lastFocusedInput = blankEntries[0].input;
        }

        renderBlankActions(api, stage, blankEntries, sentIdx);
    }

    function renderBlankActions(api, stage, blankEntries, sentIdx) {
        const actions = stage.querySelector('#m-actions');
        actions.innerHTML = '';

        if (api.state.sentencePassed) {
            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = 'm-btn m-btn-success';
            nextBtn.innerHTML = '下一句 <i class="fas fa-arrow-right"></i>';
            nextBtn.addEventListener('click', api.goNextSentence);
            actions.appendChild(nextBtn);
            return;
        }

        const checkBtn = document.createElement('button');
        checkBtn.type = 'button';
        checkBtn.className = 'm-btn m-btn-primary';
        checkBtn.innerHTML = '<i class="fas fa-check"></i> 檢查答案';
        checkBtn.addEventListener('click', function () {
            checkBlankAnswers(api, stage, blankEntries, sentIdx);
        });
        actions.appendChild(checkBtn);
    }

    function checkBlankAnswers(api, stage, blankEntries, sentIdx) {
        const feedback = stage.querySelector('#m-feedback');
        let almostCount = 0;
        let wrongCount = 0;
        let firstProblemInput = null;

        blankEntries.forEach(function (entry) {
            const input = entry.input;
            applyConversionWithCursor(input);

            const verdict = window.MasteryCore.compareTailo(input.value, entry.token.tl);
            input.classList.remove('is-correct', 'is-almost', 'is-wrong');

            if (verdict === 'correct') {
                input.classList.add('is-correct');
                input.value = entry.token.tl;
                input.disabled = true;
                if (api.state.currentLevel === 4) {
                    entry.clue.className = 'm-blank-clue' + (entry.token.vocab ? '' : ' no-bg');
                    entry.clue.textContent = entry.token.han;
                }
            } else if (verdict === 'almost') {
                almostCount++;
                input.classList.add('is-almost');
                api.recordWeakWord(entry.token);
                if (!firstProblemInput) firstProblemInput = input;
            } else {
                wrongCount++;
                input.classList.add('is-wrong');
                api.recordWeakWord(entry.token);
                if (!firstProblemInput) firstProblemInput = input;
            }
        });

        if (wrongCount === 0 && almostCount === 0) {
            api.state.sentencePassed = true;
            const scoreRes = api.finalizeSentenceScore(sentIdx);

            if (api.state.peekedThisSentence) {
                api.requeueCurrentSentence();
                feedback.className = 'm-feedback warn';
                feedback.innerHTML =
                    '<div>答對了！但剛才有查看提示，這句已排到本關最後，等一下不偷看再過一次！</div>' +
                    api.buildSentenceScoreHtml(scoreRes);
            } else {
                feedback.className = 'm-feedback ok';
                feedback.innerHTML =
                    '<div>全對！完全靠自己拼出來了！</div>' +
                    api.buildSentenceScoreHtml(scoreRes);
            }

            api.updateLiveScoreDisplay(stage, true);
            renderBlankActions(api, stage, blankEntries, sentIdx);
            return;
        }

        api.state.totalMistakes++;
        if (wrongCount === 0 && almostCount > 0) {
            api.recordSentencePenalty(sentIdx, 'tone');
            feedback.className = 'm-feedback warn';
            feedback.textContent = api.state.quizMode === 'random10'
            ? '差一點點！黃框字詞的拼字完全正確，請再檢查一下聲調喔！（聲調修正 -0.5 分）'
            : '差一點點！黃框字詞的拼字完全正確，請再檢查一下聲調喔！（聲調修正 -5 分）';
        } else {
            api.recordSentencePenalty(sentIdx, 'retry');
            feedback.className = 'm-feedback err';
            feedback.textContent =
                '還有 ' + (wrongCount + almostCount) + ' 格需要修正（紅框：拼字有誤，黃框：聲調有誤），卡關可長按眼睛偷看。';
        }

        if (firstProblemInput) {
            firstProblemInput.focus();
            lastFocusedInput = firstProblemInput;
        }
    }

    // -----------------------------------------------------
    // 4. Lv.4 蓋牌自檢模式（提交自評後顯示單句與累加總分）
    // -----------------------------------------------------
    function renderLv4Flip(api, stage, sent) {
        const sentIdx = api.state.queue[api.state.queuePos];
        const wordCount = sent.tokens.filter(function (t) { return t.type === 'word'; }).length;

        stage.innerHTML =
            api.buildStatusBarHtml(sent) +
            '<div class="m-instruction">' +
                '<span><i class="fas fa-clone"></i> ' + api.LEVEL_META[4].desc + '</span>' +
                buildLv4ModeSwitchHtml('flip') +
            '</div>' +
            '<div class="m-flip-card">' +
                '<p class="m-flip-prompt">本句共 <strong>' + wordCount + '</strong> 個詞（第 ' + sent.paraNum + ' 段）。<br>請先聽上方原音，試著不看課文唸出或默唸整句，再按下翻牌核對！</p>' +
                '<div id="m-flip-reveal-area"></div>' +
            '</div>' +
            '<div class="m-feedback" id="m-feedback"></div>' +
            '<div class="m-actions" id="m-actions"></div>';

        api.bindStatusBarAudio(stage, sent);
        bindLv4Switch(api, stage);

        const revealArea = stage.querySelector('#m-flip-reveal-area');
        const feedback = stage.querySelector('#m-feedback');
        const actions = stage.querySelector('#m-actions');

        const flipBtn = document.createElement('button');
        flipBtn.type = 'button';
        flipBtn.className = 'm-btn m-btn-primary';
        flipBtn.innerHTML = '<i class="fas fa-eye"></i> 翻牌核對課文';

        flipBtn.addEventListener('click', function () {
            let wIdx = 0;
            const htmlParts = sent.tokens.map(function (tk) {
                if (tk.type === 'punct') {
                    return '<span class="m-punct">' + api.escapeHtml(tk.text) + '</span>';
                }
                const html = api.buildWordStackHtml(tk, wIdx % 2 === 1);
                wIdx++;
                return html;
            });

            revealArea.innerHTML = '<div class="m-flip-answer">' + htmlParts.join('') + '</div>';

            actions.innerHTML = '';

            const retryBtn = document.createElement('button');
            retryBtn.type = 'button';
            retryBtn.className = 'm-btn m-btn-warn';
            retryBtn.innerHTML = '<i class="fas fa-redo"></i> 還卡卡的，稍後再練';
            retryBtn.addEventListener('click', function () {
                api.state.totalMistakes++;
                api.recordSentencePenalty(sentIdx, 'retry');
                sent.tokens.forEach(function (tk) {
                    if (tk.type === 'word' && tk.vocab) api.recordWeakWord(tk);
                });
                api.requeueCurrentSentence();
                api.goNextSentence();
            });

            const passBtn = document.createElement('button');
            passBtn.type = 'button';
            passBtn.className = 'm-btn m-btn-success';
            passBtn.innerHTML = '<i class="fas fa-check-circle"></i> 順暢唸出來了！';
            passBtn.addEventListener('click', function () {
                const scoreRes = api.finalizeSentenceScore(sentIdx);
                feedback.className = 'm-feedback ok';
                feedback.innerHTML =
                    '<div>太棒了！這一句已經內化成功！</div>' +
                    api.buildSentenceScoreHtml(scoreRes);
                api.updateLiveScoreDisplay(stage, true);

                actions.innerHTML = '';
                const nextBtn = document.createElement('button');
                nextBtn.type = 'button';
                nextBtn.className = 'm-btn m-btn-success';
                nextBtn.innerHTML = '下一句 <i class="fas fa-arrow-right"></i>';
                nextBtn.addEventListener('click', api.goNextSentence);
                actions.appendChild(nextBtn);
            });

            actions.appendChild(retryBtn);
            actions.appendChild(passBtn);
        });

        actions.appendChild(flipBtn);
    }

    // -----------------------------------------------------
    // 5. 關卡通關結算畫面（總課文評分＋等第＋弱點詞彙）
    // -----------------------------------------------------
function renderComplete(api, stage) {
        const lv = api.state.currentLevel;
        const isRandom = api.state.quizMode === 'random10';
        const sentCount = api.getActiveTotal ? api.getActiveTotal() : api.state.lessonData.sentences.length;
        const finalScore = api.getTotalLessonScore();
        const grade = api.getGradeInfo(finalScore);
        const modeTitleTag = isRandom ? '（隨機 ' + sentCount + ' 題）' : '';

        const weakEntries = Object.keys(api.state.weakWords)
            .map(function (key) {
                const parts = key.split('|');
                return { han: parts[0], tl: parts[1] || '', count: api.state.weakWords[key] };
            })
            .sort(function (a, b) { return b.count - a.count; })
            .slice(0, 8);

        let weakHtml = '';
        if (weakEntries.length > 0) {
            const tags = weakEntries.map(function (w) {
                return '<span class="m-weak-tag"><strong>' + api.escapeHtml(w.han) + '</strong> ' + api.escapeHtml(w.tl) + '</span>';
            }).join('');
            weakHtml =
                '<div class="m-weak-list">' +
                    '<strong><i class="fas fa-exclamation-triangle"></i> 本課容易卡關的詞彙（建議多唸兩次）：</strong>' +
                    '<div class="m-weak-tags">' + tags + '</div>' +
                '</div>';
        }

        const nextLvBtnHtml = lv < 4
            ? '<button type="button" class="m-btn m-btn-success" id="m-next-lv-btn">挑戰 ' + api.LEVEL_META[lv + 1].name + ' <i class="fas fa-arrow-right"></i></button>'
            : '';

        const replayText = isRandom ? ('再抽 ' + sentCount + ' 題練習') : '再練一次本關';

        stage.innerHTML =
            '<div class="m-complete-box">' +
                '<div class="m-complete-icon"><i class="fas fa-trophy"></i></div>' +
                '<div class="m-complete-title">' + api.LEVEL_META[lv].name + modeTitleTag + ' 通關完成！</div>' +
                '<div class="m-final-score-banner">' +
                    '<div class="m-final-grade ' + grade.cls + '">' + grade.letter + '</div>' +
                    '<div class="m-final-score-text">' +
                        '<div class="m-final-score-label">本關總評分（' + grade.label + '）</div>' +
                        '<div class="m-final-score-val">' + finalScore + ' <span>/ 100 分</span></div>' +
                    '</div>' +
                '</div>' +
                '<div class="m-stats-grid">' +
                    '<div class="m-stat-card">' +
                        '<div class="m-stat-num">' + sentCount + '</div>' +
                        '<div class="m-stat-label">' + (isRandom ? '本輪抽題數' : '本關總句數') + '</div>' +
                    '</div>' +
                    '<div class="m-stat-card">' +
                        '<div class="m-stat-num">' + api.state.totalMistakes + '</div>' +
                        '<div class="m-stat-label">重試／修正次數</div>' +
                    '</div>' +
                    '<div class="m-stat-card">' +
                        '<div class="m-stat-num">' + api.state.totalPeeks + '</div>' +
                        '<div class="m-stat-label">查看提示次數</div>' +
                    '</div>' +
                '</div>' +
                weakHtml +
                '<div class="m-actions">' +
                    '<button type="button" class="m-btn m-btn-secondary" id="m-replay-lv-btn"><i class="fas fa-redo"></i> ' + replayText + '</button>' +
                    nextLvBtnHtml +
                    '<button type="button" class="m-btn m-btn-primary" id="m-back-lesson-btn"><i class="fas fa-book-open"></i> 返回課文</button>' +
                '</div>' +
            '</div>';

        stage.querySelector('#m-replay-lv-btn').addEventListener('click', function () {
            api.switchLevel(lv);
        });
        stage.querySelector('#m-back-lesson-btn').addEventListener('click', api.closeModal);

        const nextLvBtn = stage.querySelector('#m-next-lv-btn');
        if (nextLvBtn) {
            nextLvBtn.addEventListener('click', function () {
                api.switchLevel(lv + 1);
            });
        }
    }
   return {
        renderBlankLevel: renderBlankLevel,
        renderLv4Flip: renderLv4Flip,
        renderComplete: renderComplete
    };
})();

// 網頁載入完成後，自動在有課文的章節底部加上「精熟課文」按鈕
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
        window.MasteryApp.init();
    });
} else {
    window.MasteryApp.init();
}
/* =========================================================
   隱藏教師時間軸打點小工具（僅網址帶 ?sync=1 時啟動）
   平常網頁完全不顯示任何按鈕，不影響學生介面
   ========================================================= */
(function () {
    'use strict';

    const params = new URLSearchParams(window.location.search);
    if (params.get('sync') !== '1') return;

    const syncAudio = new Audio();
    const syncStore = {}; // { lessonId: { sentId: [start, end] } }
    let panelEl = null;
    let currentLessonId = '';
    let currentLessonData = null;
    let currentParaNum = 1;
    let paraSentences = [];
    let activeIdx = 0;

    function round2(num) {
        return Math.round(num * 100) / 100;
    }

    function getAvailableLessons() {
        return Array.from(document.querySelectorAll('.lesson-content'))
            .filter(function (el) { return el.querySelectorAll('p').length > 0; })
            .map(function (el) { return el.id; });
    }

    function ensureLessonStore(lessonId, lessonData) {
        if (!syncStore[lessonId]) {
            syncStore[lessonId] = {};
            lessonData.sentences.forEach(function (s) {
                const existing = window.MasteryCore.getAudioSyncRange(lessonId, s.id);
                if (existing) {
                    syncStore[lessonId][s.id] = [round2(existing.start), round2(existing.end)];
                }
            });
        }
        return syncStore[lessonId];
    }

    function buildSyncPanel() {
        if (panelEl) return;

        const lessons = getAvailableLessons();
        if (lessons.length === 0) return;

        panelEl = document.createElement('div');
        panelEl.id = 'm-sync-panel';
        panelEl.innerHTML =
            '<div class="ms-head">' +
                '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
                    '<strong style="font-size:18px;color:#38bdf8;"><i class="fas fa-stopwatch"></i> 教師音檔打點工具</strong>' +
                    '<select id="ms-lesson-select" style="padding:6px 10px;border-radius:6px;font-size:15px;"></select>' +
                    '<select id="ms-para-select" style="padding:6px 10px;border-radius:6px;font-size:15px;"></select>' +
                    '<span id="ms-clock" style="font-family:monospace;font-size:16px;color:#fde047;min-width:110px;">0.00s / 0.00s</span>' +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                    '<button type="button" class="m-btn m-btn-primary" id="ms-play-btn" style="padding:8px 16px;font-size:15px;"><i class="fas fa-play"></i> 播放本段</button>' +
                    '<button type="button" class="m-btn m-btn-warn" id="ms-mark-btn" style="padding:8px 16px;font-size:15px;"><i class="fas fa-flag"></i> 標記此句結束（空白鍵）</button>' +
                    '<button type="button" class="m-btn m-btn-secondary" id="ms-reset-para" style="padding:8px 14px;font-size:14px;">重設本段</button>' +
                    '<button type="button" class="m-btn m-btn-success" id="ms-apply-btn" style="padding:8px 16px;font-size:15px;">套用並試玩</button>' +
                    '<button type="button" class="m-btn m-btn-secondary" id="ms-close-btn" style="padding:8px 14px;font-size:14px;">關閉</button>' +
                '</div>' +
            '</div>' +
            '<div class="ms-body">' +
                '<p style="color:#94a3b8;font-size:14px;margin:0 0 12px;">操作方式：按「播放本段」後，每聽完目前藍框句子就按一下 <strong>空白鍵（Space）</strong>，系統會自動記下結束秒數並跳到下一句。也可直接修改數字或點擊任一句試聽。</p>' +
                '<div id="ms-rows"></div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;">' +
                    '<strong style="color:#4ade80;font-size:14px;">匯出程式碼（貼入 mastery.js 前半部的 BUILTIN_AUDIO_SYNC 即可永久生效）：</strong>' +
                    '<button type="button" class="m-btn m-btn-primary" id="ms-copy-btn" style="padding:6px 14px;font-size:13px;"><i class="fas fa-copy"></i> 複製內容</button>' +
                '</div>' +
                '<textarea id="ms-output" class="ms-output" readonly></textarea>' +
            '</div>';

        document.body.appendChild(panelEl);

        const lessonSelect = panelEl.querySelector('#ms-lesson-select');
        lessons.forEach(function (id) {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = id;
            lessonSelect.appendChild(opt);
        });

        lessonSelect.addEventListener('change', function () {
            loadSyncLesson(lessonSelect.value);
        });

        panelEl.querySelector('#ms-para-select').addEventListener('change', function (e) {
            loadSyncParagraph(Number(e.target.value));
        });

        panelEl.querySelector('#ms-play-btn').addEventListener('click', function (e) {
            e.currentTarget.blur();
            toggleSyncPlay();
        });

        panelEl.querySelector('#ms-mark-btn').addEventListener('click', function (e) {
            e.currentTarget.blur();
            markCurrentSentenceEnd();
        });

        panelEl.querySelector('#ms-reset-para').addEventListener('click', function (e) {
            e.currentTarget.blur();
            const map = syncStore[currentLessonId];
            if (map) {
                paraSentences.forEach(function (s) { delete map[s.id]; });
            }
            activeIdx = 0;
            syncAudio.pause();
            syncAudio.currentTime = 0;
            renderSyncRows();
            updateSyncOutput();
        });

        panelEl.querySelector('#ms-copy-btn').addEventListener('click', function () {
            const out = panelEl.querySelector('#ms-output');
            out.select();
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(out.value);
            } else {
                document.execCommand('copy');
            }
            alert('已複製時間軸程式碼！貼到 mastery.js 的 BUILTIN_AUDIO_SYNC 大括號內即可永久保存。');
        });

        panelEl.querySelector('#ms-apply-btn').addEventListener('click', function () {
            Object.keys(syncStore).forEach(function (lid) {
                window.MasteryCore.setTempAudioSync(lid, syncStore[lid]);
            });
            syncAudio.pause();
            panelEl.style.display = 'none';
            alert('已暫時套用剛剛標記的時間軸，現在可以直接點選「精熟課文」測試精準切句效果！');
        });

        panelEl.querySelector('#ms-close-btn').addEventListener('click', function () {
            syncAudio.pause();
            panelEl.style.display = 'none';
        });

        window.addEventListener('keydown', function (e) {
            if (!panelEl || panelEl.style.display === 'none') return;
            const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (e.code === 'Space') {
                e.preventDefault();
                markCurrentSentenceEnd();
            }
        });

        syncAudio.addEventListener('timeupdate', updateClock);
        syncAudio.addEventListener('loadedmetadata', updateClock);
        syncAudio.addEventListener('ended', function () {
            updatePlayBtn();
            // 音檔播完時，若最後一句尚未記下結束時間，自動補上總長度
            const lastSent = paraSentences[activeIdx];
            if (lastSent && syncAudio.duration) {
                const map = syncStore[currentLessonId];
                const prevEnd = activeIdx > 0 && map[paraSentences[activeIdx - 1].id]
                    ? map[paraSentences[activeIdx - 1].id][1]
                    : 0;
                const startVal = map[lastSent.id] ? map[lastSent.id][0] : prevEnd;
                map[lastSent.id] = [round2(startVal), round2(syncAudio.duration)];
                renderSyncRows();
                updateSyncOutput();
            }
        });

        loadSyncLesson(lessons[0]);
    }

    function updateClock() {
        const el = panelEl ? panelEl.querySelector('#ms-clock') : null;
        if (!el) return;
        const cur = isNaN(syncAudio.currentTime) ? 0 : syncAudio.currentTime;
        const dur = isNaN(syncAudio.duration) ? 0 : syncAudio.duration;
        el.textContent = cur.toFixed(2) + 's / ' + dur.toFixed(2) + 's';
    }

    function updatePlayBtn() {
        const btn = panelEl ? panelEl.querySelector('#ms-play-btn') : null;
        if (!btn) return;
        btn.innerHTML = syncAudio.paused
            ? '<i class="fas fa-play"></i> 播放本段'
            : '<i class="fas fa-pause"></i> 暫停';
    }

    function toggleSyncPlay() {
        if (!syncAudio.src) return;
        if (syncAudio.paused) {
            syncAudio.play().catch(function () {});
        } else {
            syncAudio.pause();
        }
        updatePlayBtn();
    }

    function loadSyncLesson(lessonId) {
        currentLessonId = lessonId;
        currentLessonData = window.MasteryCore.parseLesson(lessonId);
        if (!currentLessonData) return;

        ensureLessonStore(lessonId, currentLessonData);

        const paraNums = [];
        currentLessonData.sentences.forEach(function (s) {
            if (paraNums.indexOf(s.paraNum) === -1) paraNums.push(s.paraNum);
        });

        const paraSelect = panelEl.querySelector('#ms-para-select');
        paraSelect.innerHTML = '';
        paraNums.forEach(function (pNum) {
            const opt = document.createElement('option');
            opt.value = pNum;
            opt.textContent = '第 ' + pNum + ' 段';
            paraSelect.appendChild(opt);
        });

        loadSyncParagraph(paraNums[0] || 1);
    }

    function loadSyncParagraph(paraNum) {
        currentParaNum = paraNum;
        paraSentences = currentLessonData.sentences.filter(function (s) {
            return s.paraNum === paraNum;
        });
        activeIdx = 0;

        syncAudio.pause();
        const src = paraSentences[0] ? paraSentences[0].audioSrc : '';
        syncAudio.src = src;
        syncAudio.currentTime = 0;
        updatePlayBtn();
        updateClock();
        renderSyncRows();
        updateSyncOutput();
    }

    function markCurrentSentenceEnd() {
        if (!paraSentences[activeIdx]) return;
        const map = syncStore[currentLessonId];
        const sent = paraSentences[activeIdx];
        const now = round2(syncAudio.currentTime || 0);

        const prevEnd = activeIdx > 0 && map[paraSentences[activeIdx - 1].id]
            ? map[paraSentences[activeIdx - 1].id][1]
            : 0;
        const startVal = map[sent.id] ? map[sent.id][0] : prevEnd;

        if (now <= startVal) return;

        map[sent.id] = [round2(startVal), now];

        // 自動把下一句的起點接上此句的終點
        if (activeIdx + 1 < paraSentences.length) {
            const nextSent = paraSentences[activeIdx + 1];
            const nextEnd = map[nextSent.id] ? map[nextSent.id][1] : round2(now + 2);
            map[nextSent.id] = [now, Math.max(nextEnd, round2(now + 0.5))];
            activeIdx++;
        } else {
            syncAudio.pause();
            updatePlayBtn();
        }

        renderSyncRows();
        updateSyncOutput();
    }

    function renderSyncRows() {
        const container = panelEl.querySelector('#ms-rows');
        const map = syncStore[currentLessonId] || {};
        container.innerHTML = '';

        paraSentences.forEach(function (sent, idx) {
            const pair = map[sent.id];
            const row = document.createElement('div');
            row.className = 'ms-row' + (idx === activeIdx ? ' is-current' : '') + (pair ? ' is-done' : '');

            const textDiv = document.createElement('div');
            textDiv.innerHTML =
                '<div style="font-size:13px;color:#94a3b8;">' + sent.id + '（第 ' + sent.paraSentIndex + '/' + sent.paraSentTotal + ' 句）</div>' +
                '<div style="font-size:18px;font-weight:bold;">' + window.MasteryApp.escapeHtml(sent.plainHan) + '</div>' +
                '<div style="font-size:13px;color:#cbd5e1;">' + window.MasteryApp.escapeHtml(sent.plainTl) + '</div>';

            const inputsDiv = document.createElement('div');
            inputsDiv.className = 'ms-time-inputs';

            const startInput = document.createElement('input');
            startInput.type = 'number';
            startInput.step = '0.1';
            startInput.min = '0';
            startInput.placeholder = '起(秒)';
            startInput.value = pair ? pair[0] : '';

            const endInput = document.createElement('input');
            endInput.type = 'number';
            endInput.step = '0.1';
            endInput.min = '0';
            endInput.placeholder = '迄(秒)';
            endInput.value = pair ? pair[1] : '';

            function saveManual() {
                const sVal = parseFloat(startInput.value);
                const eVal = parseFloat(endInput.value);
                if (!isNaN(sVal) && !isNaN(eVal) && eVal > sVal) {
                    map[sent.id] = [round2(sVal), round2(eVal)];
                    row.classList.add('is-done');
                    updateSyncOutput();
                }
            }

            startInput.addEventListener('change', saveManual);
            endInput.addEventListener('change', saveManual);
            inputsDiv.addEventListener('click', function (e) { e.stopPropagation(); });

            inputsDiv.appendChild(startInput);
            inputsDiv.appendChild(document.createTextNode(' ~ '));
            inputsDiv.appendChild(endInput);

            row.appendChild(textDiv);
            row.appendChild(inputsDiv);

            row.addEventListener('click', function () {
                activeIdx = idx;
                if (pair && !isNaN(pair[0])) {
                    syncAudio.currentTime = pair[0];
                    updateClock();
                }
                renderSyncRows();
            });

            container.appendChild(row);
        });
    }

    function updateSyncOutput() {
        const out = panelEl.querySelector('#ms-output');
        const cleaned = {};
        Object.keys(syncStore).forEach(function (lid) {
            if (Object.keys(syncStore[lid]).length > 0) {
                cleaned[lid] = syncStore[lid];
            }
        });
        out.value = 'const BUILTIN_AUDIO_SYNC = ' + JSON.stringify(cleaned, null, 2) + ';';
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', buildSyncPanel);
    } else {
        buildSyncPanel();
    }
})();
/* =========================================================
   學生端成績上傳模組（PIN 碼驗證＋依班級座號覆蓋更新）
   ========================================================= */
window.MasteryUpload = (function () {
    'use strict';

    const STORAGE_KEY = 'taigi_mastery_student_profile';
    let overlayEl = null;

    function loadProfile() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        } catch (e) {
            return {};
        }
    }

    function saveProfile(profile) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
        } catch (e) {}
    }

    function sanitizePin(raw) {
        return String(raw || '').trim().toUpperCase().replace(/[.#$\[\]\/\\\s]+/g, '');
    }

    function normalizeSeat(seatNo) {
        const numSeat = parseInt(seatNo, 10);
        return !isNaN(numSeat)
            ? String(numSeat)
            : String(seatNo || '').trim().replace(/[.#$\[\]\/\\\s]+/g, '_');
    }

    function makeRecordKey(className, seatNo) {
        const cleanClass = String(className || '').trim().replace(/[.#$\[\]\/\\\s]+/g, '_');
        return cleanClass + '_' + normalizeSeat(seatNo);
    }

    function ensureOverlay() {
        if (overlayEl) return overlayEl;

        overlayEl = document.createElement('div');
        overlayEl.id = 'm-upload-overlay';
        overlayEl.innerHTML =
            '<div class="m-upload-card" style="max-height:90vh;overflow-y:auto;">' +
                '<div class="m-upload-title"><i class="fas fa-cloud-upload-alt" style="color:#10b981;"></i> 上傳本關成績</div>' +
                '<div class="m-upload-summary" id="mu-summary"></div>' +
                '<div class="m-upload-row-2">' +
                    '<div class="m-upload-field">' +
                        '<label for="mu-pin">課堂 PIN 碼</label>' +
                        '<input type="text" id="mu-pin" placeholder="例如：7031" autocomplete="off">' +
                    '</div>' +
                    '<div class="m-upload-field">' +
                        '<label for="mu-class">班級</label>' +
                        '<input type="text" id="mu-class" placeholder="例如：703" autocomplete="off">' +
                    '</div>' +
                '</div>' +
                '<div class="m-upload-row-2">' +
                    '<div class="m-upload-field" style="flex:0.45;">' +
                        '<label for="mu-seat1">座號1</label>' +
                        '<input type="number" id="mu-seat1" min="1" max="99" placeholder="例如：5" inputmode="numeric">' +
                    '</div>' +
                    '<div class="m-upload-field" style="flex:1;">' +
                        '<label for="mu-name1">姓名1</label>' +
                        '<input type="text" id="mu-name1" placeholder="請輸入真實姓名" autocomplete="off">' +
                    '</div>' +
                '</div>' +
                '<div class="m-upload-row-2">' +
                    '<div class="m-upload-field" style="flex:0.45;">' +
                        '<label for="mu-seat2">座號2</label>' +
                        '<input type="number" id="mu-seat2" min="1" max="99" placeholder="選填" inputmode="numeric">' +
                    '</div>' +
                    '<div class="m-upload-field" style="flex:1;">' +
                        '<label for="mu-name2">姓名2(若有)</label>' +
                        '<input type="text" id="mu-name2" placeholder="兩人共用平板時填寫" autocomplete="off">' +
                    '</div>' +
                '</div>' +
                '<div class="m-upload-msg" id="mu-msg"></div>' +
                '<div class="m-upload-actions">' +
                    '<button type="button" class="m-btn m-btn-secondary" id="mu-cancel-btn" style="padding:10px 18px;font-size:15px;">取消</button>' +
                    '<button type="button" class="m-btn m-btn-success" id="mu-submit-btn" style="padding:10px 20px;font-size:15px;"><i class="fas fa-paper-plane"></i> 確認上傳</button>' +
                '</div>' +
            '</div>';

        document.body.appendChild(overlayEl);

        overlayEl.querySelector('#mu-cancel-btn').addEventListener('click', close);
        overlayEl.addEventListener('click', function (e) {
            if (e.target === overlayEl) close();
        });
        overlayEl.querySelector('#mu-submit-btn').addEventListener('click', submitScore);

        return overlayEl;
    }

    function showMsg(text, isErr) {
        const msgEl = overlayEl.querySelector('#mu-msg');
        msgEl.textContent = text;
        msgEl.className = 'm-upload-msg is-show ' + (isErr ? 'is-err' : 'is-ok');
    }

    function clearMsg() {
        const msgEl = overlayEl.querySelector('#mu-msg');
        msgEl.textContent = '';
        msgEl.className = 'm-upload-msg';
    }

    function open() {
        const app = window.MasteryApp;
        if (!app || !app.state || !app.state.lessonData) return;

        ensureOverlay();
        clearMsg();

        const st = app.state;
     const lv = st.currentLevel || 1;
     const baseLvName = (app.LEVEL_META && app.LEVEL_META[lv]) ? app.LEVEL_META[lv].name : ('Lv.' + lv);
     const lvName = st.quizMode === 'random10' ? (baseLvName + '（隨機10題）') : baseLvName;
     const score = app.getTotalLessonScore();
     const doneCount = Object.keys(st.sentenceScores || {}).length;
     const totalCount = app.getActiveTotal ? app.getActiveTotal() : st.lessonData.sentences.length;

        overlayEl.querySelector('#mu-summary').innerHTML =
            '課別：' + app.escapeHtml(st.lessonData.lessonId + ' ' + st.lessonData.title) +
            '｜關卡：' + app.escapeHtml(lvName) + '<br>' +
            '目前進度：已完成 ' + doneCount + ' / ' + totalCount + ' 句｜' +
            '將上傳分數：<strong>' + score + ' 分</strong>';

        // 自動帶入上次填過的班級、座號與姓名（PIN 碼維持空白避免誤傳舊場次）
        const profile = loadProfile();
        overlayEl.querySelector('#mu-pin').value = '';
        overlayEl.querySelector('#mu-class').value = profile.className || '';
        overlayEl.querySelector('#mu-seat1').value = profile.seatNo1 || profile.seatNo || '';
        overlayEl.querySelector('#mu-name1').value = profile.studentName1 || profile.studentName || '';
        overlayEl.querySelector('#mu-seat2').value = profile.seatNo2 || '';
        overlayEl.querySelector('#mu-name2').value = profile.studentName2 || '';

        const submitBtn = overlayEl.querySelector('#mu-submit-btn');
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> 確認上傳';

        overlayEl.classList.add('is-open');
        overlayEl.querySelector('#mu-pin').focus();
    }

    function close() {
        if (overlayEl) {
            overlayEl.classList.remove('is-open');
        }
    }

    async function submitScore() {
        if (!window.MasteryDB) {
            showMsg('尚未連接資料庫，請確認網路連線或聯繫老師。', true);
            return;
        }

        const app = window.MasteryApp;
        const st = app.state;
        const pin = sanitizePin(overlayEl.querySelector('#mu-pin').value);
        const className = overlayEl.querySelector('#mu-class').value.trim();
        const seat1 = overlayEl.querySelector('#mu-seat1').value.trim();
        const name1 = overlayEl.querySelector('#mu-name1').value.trim();
        const seat2 = overlayEl.querySelector('#mu-seat2').value.trim();
        const name2 = overlayEl.querySelector('#mu-name2').value.trim();

        if (!pin) {
            showMsg('請輸入老師公告的 PIN 碼！', true);
            overlayEl.querySelector('#mu-pin').focus();
            return;
        }
        if (!className || !seat1 || !name1) {
            showMsg('班級、座號1、姓名1 都要填寫完整喔！', true);
            return;
        }

        const hasSeat2 = seat2 !== '';
        const hasName2 = name2 !== '';
        if (hasSeat2 !== hasName2) {
            showMsg('若為兩人共用平板，「座號2」與「姓名2(若有)」兩欄都要填寫喔！', true);
            return;
        }

        const hasStudent2 = hasSeat2 && hasName2;
        const key1 = makeRecordKey(className, seat1);
        const key2 = hasStudent2 ? makeRecordKey(className, seat2) : '';

        if (hasStudent2 && key1 === key2) {
            showMsg('座號1 與 座號2 不能填成同一個號碼喔！', true);
            return;
        }

        const submitBtn = overlayEl.querySelector('#mu-submit-btn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 上傳中...';
        clearMsg();

        try {
            const metaSnap = await window.MasteryDB.ref('sessions/' + pin + '/meta').once('value');
            const meta = metaSnap.val();

            if (!meta) {
                showMsg('找不到 PIN 碼「' + pin + '」，請檢查是否打錯！', true);
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> 確認上傳';
                return;
            }
            if (meta.open !== true) {
                showMsg('PIN 碼「' + pin + '」已關閉收件，無法再上傳喔！', true);
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> 確認上傳';
                return;
            }

         const lv = st.currentLevel || 1;
         const baseLvName = (app.LEVEL_META && app.LEVEL_META[lv]) ? app.LEVEL_META[lv].name : ('Lv.' + lv);
         const lvName = st.quizMode === 'random10' ? (baseLvName + '（隨機10題）') : baseLvName;
         const score = app.getTotalLessonScore();
         const doneCount = Object.keys(st.sentenceScores || {}).length;
         const totalCount = app.getActiveTotal ? app.getActiveTotal() : st.lessonData.sentences.length;
            const now = Date.now();
            const cleanSeat1 = normalizeSeat(seat1);
            const cleanSeat2 = hasStudent2 ? normalizeSeat(seat2) : '';

            const baseRecord = {
                className: className,
                lessonId: st.lessonData.lessonId,
                level: lv,
                levelName: lvName,
                score: score,
                doneCount: doneCount,
                totalCount: totalCount,
                updatedAt: now
            };

            const updates = {};
            updates[key1] = Object.assign({}, baseRecord, {
                seatNo: cleanSeat1,
                studentName: name1,
                partner: hasStudent2 ? (cleanSeat2 + '號 ' + name2) : ''
            });

            if (hasStudent2) {
                updates[key2] = Object.assign({}, baseRecord, {
                    seatNo: cleanSeat2,
                    studentName: name2,
                    partner: cleanSeat1 + '號 ' + name1
                });
            }

            await window.MasteryDB.ref('sessions/' + pin + '/records').update(updates);

            saveProfile({
                className: className,
                seatNo1: cleanSeat1,
                studentName1: name1,
                seatNo2: cleanSeat2,
                studentName2: hasStudent2 ? name2 : ''
            });

            const okText = hasStudent2
                ? ('上傳成功！已登記 ' + className + ' 班 ' + cleanSeat1 + ' 號 ' + name1 + '、' + cleanSeat2 + ' 號 ' + name2 + '：各 ' + score + ' 分')
                : ('上傳成功！已登記 ' + className + ' 班 ' + cleanSeat1 + ' 號 ' + name1 + '：' + score + ' 分');

            showMsg(okText, false);
            submitBtn.innerHTML = '<i class="fas fa-check"></i> 已上傳';
            setTimeout(function () {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-redo"></i> 更新分數';
            }, 1200);
        } catch (err) {
            console.error('成績上傳失敗：', err);
            showMsg('上傳失敗，請檢查平板網路後再試一次。', true);
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> 確認上傳';
        }
    }

    return {
        open: open,
        close: close
    };
})();

