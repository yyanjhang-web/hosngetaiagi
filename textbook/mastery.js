/* =========================================================
   台語課文系統 - 精熟課文模組 (mastery.js - 前半部)
   包含：台羅數字轉調號引擎、寬容比對器、現有課文 DOM 自動解析器
   ========================================================= */

window.MasteryCore = (function () {
    'use strict';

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

    /**
     * 將單一數字調音節轉成台羅調號 (例如: tai5 -> tâi, thng5 -> thn̂g, m7 -> m̄)
     */
    function applyToneToSyllable(rawSyllable) {
        const match = rawSyllable.match(/^([a-zA-Z\u0300-\u036f]+)([1-9])$/);
        if (!match) return rawSyllable;

        // 先移除可能已存在的舊調號，避免重複疊加
        const base = match[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const toneNum = match[2];
        const mark = TONE_MARKS[toneNum] || '';
        if (!mark) return base;

        const lower = base.toLowerCase();
        let targetIdx = -1;

        // 依教育部台羅標調優先順序尋找落點
        // 1. a 最優先
        const idxA = lower.indexOf('a');
        if (idxA !== -1) {
            targetIdx = idxA;
        }
        // 2. oo 標在第一個 o
        else if (lower.indexOf('oo') !== -1) {
            targetIdx = lower.indexOf('oo');
        }
        // 3. e 次之
        else if (lower.indexOf('e') !== -1) {
            targetIdx = lower.indexOf('e');
        }
        // 4. o 再次之
        else if (lower.indexOf('o') !== -1) {
            targetIdx = lower.indexOf('o');
        }
        // 5. i / u 雙母音標在後者 (iu -> u, ui -> i)，單母音標自己
        else {
            const lastIU = Math.max(lower.lastIndexOf('i'), lower.lastIndexOf('u'));
            if (lastIU !== -1) {
                targetIdx = lastIU;
            }
            // 6. 韻化輔音 m
            else if (lower.indexOf('m') !== -1) {
                targetIdx = lower.indexOf('m');
            }
            // 7. 韻化輔音 ng (含 nng，標在 g 前面的那個 n)
            else if (lower.indexOf('ng') !== -1) {
                targetIdx = lower.indexOf('ng');
            }
        }

        if (targetIdx === -1) return base;

        const result = base.slice(0, targetIdx + 1) + mark + base.slice(targetIdx + 1);
        return result.normalize('NFC');
    }

    /**
     * 將整串含數字調的文字即時轉為台羅調號
     */
    function convertNumbersToTailo(str) {
        if (!str) return '';
        return str.replace(/[a-zA-Z\u0300-\u036f]+[1-9]/g, function (seg) {
            return applyToneToSyllable(seg);
        });
    }

    /**
     * 移除所有聲調符號與非英文字母（用於檢查「拼字對但聲調錯」）
     */
    function stripTonesAndSep(str) {
        return convertNumbersToTailo(str)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
    }

    /**
     * 保留聲調符號，但正規化大小寫與連字號/空白差異
     */
    function normalizeForExact(str) {
        return convertNumbersToTailo(str)
            .normalize('NFC')
            .toLowerCase()
            .replace(/[-\s'’]+/g, '')
            .trim();
    }

    /**
     * 比對學生輸入與標準台羅答案
     * 回傳: 'correct' | 'almost' (拼字對但聲調錯) | 'wrong'
     */
    function compareTailo(userInput, targetTailo) {
        const cleanedInput = (userInput || '').trim();
        if (!cleanedInput) return 'wrong';

        const normUser = normalizeForExact(cleanedInput);
        const normTarget = normalizeForExact(targetTailo);

        if (normUser === normTarget) {
            return 'correct';
        }

        // 檢查是否只有聲調不符（拼字字母完全正確）
        const baseUser = stripTonesAndSep(cleanedInput);
        const baseTarget = stripTonesAndSep(targetTailo);
        if (baseUser && baseUser === baseTarget) {
            return 'almost';
        }

        return 'wrong';
    }

    /**
     * 產生 Lv.3 用的音節首字母提示 (例: thinn-khì -> t____-k__)
     */
    function makeSyllableHint(tailo) {
        if (!tailo) return '';
        return tailo
            .split(/(--|-)/)
            .map(function (part) {
                if (part === '-' || part === '--') return part;
                const trimmed = part.trim();
                if (!trimmed) return '';
                // 取出第一個純英文字母（不含調號）
                const base = trimmed.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                if (base.length <= 1) return '_';
                return base[0] + '_'.repeat(Math.min(base.length - 1, 3));
            })
            .join('');
    }

    // -----------------------------------------------------
    // 2. 現有 HTML 課文 DOM 自動解析器
    // -----------------------------------------------------

    /**
     * 從 <ruby> 節點取出漢字、台羅與是否為重點詞語
     */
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

    /**
     * 判斷某段文字中是否包含拉丁字母（用來排除像「零食」這種華語註解）
     */
    function hasLatinLetter(str) {
        return /[a-zA-Z]/.test(str || '');
    }

    /**
     * 掃描整個 <p> 節點，將相連的 <ruby> 合併為詞塊，保留標點與換行
     */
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
                    // 將連續省略號 ⋯⋯ 或標點逐字切開
                    const chars = txt.match(/⋯⋯|\.\.\.|./gu) || [];
                    chars.forEach(function (ch) {
                        rawItems.push({ type: 'punct', text: ch });
                    });
                }
            }
        });

        // 依台羅連字號 (- / --) 規則合併相鄰的 ruby 為完整詞塊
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
     * 將段落的 token 陣列切成適合平板練習的短句（每句約 4~12 個詞）
     */
    function splitIntoSentences(tokens, audioSrc, paraIndex) {
        const majorEndings = new Set(['。', '！', '？', '；']);
        const closingQuotes = new Set(['」', '』', '）', ')']);
        const minorBreaks = new Set(['，', '：', '⋯⋯']);

        // 第一階段：依句末標點與 <br> 切句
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
                // 若下一個符號是下引號，一併收進這一句再切斷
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

        // 第二階段：若單句詞數超過 12 個，在逗號處智慧切分，避免平板畫面過長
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

        // 幫每一個句子加上 ID、段次與對應音檔路徑
        return finalSentences
            .filter(function (s) {
                return s.some(function (t) { return t.type === 'word'; });
            })
            .map(function (sTokens, idx) {
                return {
                    id: 'p' + (paraIndex + 1) + '_s' + (idx + 1),
                    paraNum: paraIndex + 1,
                    audioSrc: audioSrc || '',
                    tokens: sTokens
                };
            });
    }

    /**
     * 解析指定課別的完整資料（標題＋所有句子＋生詞統計）
     */
    function parseLesson(lessonId) {
        const container = document.getElementById(lessonId);
        if (!container) return null;

        const paragraphs = Array.from(container.querySelectorAll('p'));
        if (paragraphs.length === 0) return null;

        // 抓取課文標題文字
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
            // 尋找緊接在段落上方的音檔播放器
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

    /**
     * 洗牌工具（確保洗牌後順序不會剛好跟原順序一模一樣）
     */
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

    // 匯出給後半部遊戲引擎使用
    return {
        convertNumbersToTailo: convertNumbersToTailo,
        compareTailo: compareTailo,
        makeSyllableHint: makeSyllableHint,
        parseLesson: parseLesson,
        shuffleCards: shuffleCards
    };
})();
