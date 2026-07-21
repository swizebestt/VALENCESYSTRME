const badwords = require("./badwords");

// Yaygın harf değişimlerini (leetspeak) normal harflere çevirir
const leetMap = {
  "4": "a",
  "@": "a",
  "3": "e",
  "1": "i",
  "!": "i",
  "0": "o",
  "5": "s",
  "$": "s",
  "7": "t",
};

function normalizeText(text) {
  let t = text.toLowerCase();

  // Türkçe karakterleri sadeleştirme (isteğe bağlı, kaçış yollarını kapatmak için)
  t = t
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u");

  // leetspeak dönüşümü
  t = t
    .split("")
    .map((ch) => leetMap[ch] || ch)
    .join("");

  // tekrarlanan harfleri teke indir (siiiiktir -> sitir, aaamk -> amk)
  t = t.replace(/(.)\1+/g, "$1");

  // boşluklu/noktalı yazımları birleştirmeye yardımcı olacak versiyon
  const collapsed = t.replace(/[\s._\-*]+/g, "");

  return { normal: t, collapsed };
}

function normalizeWord(word) {
  return normalizeText(word).collapsed;
}

const normalizedBadwords = badwords.map((w) => normalizeWord(w));

function containsProfanity(message) {
  const { normal } = normalizeText(message);
  // boşluk, nokta, virgül, alt çizgi, tire gibi ayraçların hepsini kelime
  // sınırı say (hem normal kelimeler hem de "s.i.k.t.i.r" tarzı bypass için)
  const tokens = normal.split(/[\s._,\-*]+/).filter(Boolean);

  // 1) kelime kelime tam eşleşme kontrolü ("siktir", "s1kt1r", "siiiktir" vb.)
  for (const w of tokens) {
    const nw = normalizeWord(w);
    if (normalizedBadwords.includes(nw)) return true;
  }

  // 2) harf aralarına boşluk/nokta koyarak yazılanları yakalamak için
  //    (örn. "s i k t i r" veya "s.i.k.t.i.r"): sadece TEK HARFLİK ardışık
  //    tokenları birleştirip tam eşleşme arıyoruz. Bu sayede "sıkı", "aşık"
  //    gibi gerçek kelimeler, içinde geçen kısa küfür köküyle karıştırılıp
  //    yanlışlıkla engellenmiyor (genel substring taraması yapmıyoruz).
  let buffer = "";
  for (const w of tokens) {
    if (w.length === 1) {
      buffer += normalizeWord(w);
    } else {
      if (buffer && normalizedBadwords.includes(buffer)) return true;
      buffer = "";
    }
  }
  if (buffer && normalizedBadwords.includes(buffer)) return true;

  return false;
}

module.exports = { containsProfanity, normalizeText };
