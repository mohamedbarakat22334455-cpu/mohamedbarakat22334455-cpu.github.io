/* ============================================================
   طريق العرب — رحلة العمر
   data.js — المدن، العربيات، الترقيات، الراديو، القصة
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[(Math.random() * a.length) | 0]; };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var hash = function (n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  AD.util = { clamp: clamp, lerp: lerp, rand: rand, pick: pick, fmt: fmt, hash: hash };

  AD.CONFIG = { VERSION: '3.0.0', TITLE: 'طريق العرب — رحلة العمر' };

  /* ------------------------------------------------------------
     المدن — 16 محطة، من القاهرة للرباط.
     كل مدينة: لوحة ألوان، طقس، راديو، تحدي، وناس مستنية الشحنة.
     curve/hill = توقيع الطريق (منحنى وتلال) الخاص بالمدينة.
     ------------------------------------------------------------ */
  AD.CITIES = [
    { id: 'cairo', name: 'القاهرة', country: 'مصر', target: 2400, tag: 'قلب البلد',
      sky: '#ffd79a', sky2: '#ffb267', ground: '#e9c48d', ground2: '#d9ae74', road: '#4a4f5c',
      decor: ['pyramid', 'palm', 'house', 'minaret'], accent: '#e08a2e',
      weather: 'clear', radio: { name: 'راديو المهرجانات', style: 'mahragan' },
      challenge: { kind: 'coins', value: 15, label: 'اجمع 15 عملة' },
      story: 'المستشفى في القصر العيني مستني الدوا',
      voice: 'أول مرة أمشي الشحنة دي لوحدي.',
      curve: { amp: 0.9, f1: 0.011, f2: 0.031, seed: 1.3 }, hill: { amp: 700, f1: 0.009, seed: 2.1 } },

    { id: 'alex', name: 'الإسكندرية', country: 'مصر', target: 2700, tag: 'كورنيش البحر',
      sky: '#c4e9ff', sky2: '#8ecdf0', ground: '#e7d3a8', ground2: '#d6be8d', road: '#464b58',
      decor: ['palm', 'boat', 'house', 'minaret'], accent: '#2a8fd0',
      weather: 'clear', radio: { name: 'إذاعة إسكندرية', style: 'andalus' },
      challenge: { kind: 'nonitro', value: 0, label: 'من غير نيترو خالص' },
      story: 'أهل بحري واقفين على البحر مستنيين الأكل',
      voice: 'الكورنيش على اليمين، والبحر مش مبالي.',
      curve: { amp: 1.4, f1: 0.008, f2: 0.024, seed: 4.4 }, hill: { amp: 300, f1: 0.006, seed: 0.7 } },

    { id: 'matruh', name: 'مرسى مطروح', country: 'مصر', target: 3000, tag: 'آخر مصر',
      sky: '#cdefff', sky2: '#93d3f0', ground: '#e8d8b6', ground2: '#d5c299', road: '#444a56',
      decor: ['palm', 'boat', 'house', 'minaret'], accent: '#1f8f8a',
      weather: 'sun', radio: { name: 'راديو مطروح', style: 'andalus' },
      challenge: { kind: 'clean', value: 2, label: 'خبطتين بالكتير' },
      story: 'مستشفى مطروح المركزي، الدوا بيخلص بكرة',
      voice: 'الصحرا على الشمال والبحر على اليمين، ومفيش حد في السكة.',
      curve: { amp: 0.6, f1: 0.007, f2: 0.019, seed: 2.6 }, hill: { amp: 240, f1: 0.005, seed: 1.9 } },

    { id: 'tobruk', name: 'طبرق', country: 'ليبيا', target: 3300, tag: 'بوابة ليبيا',
      sky: '#ffd9b0', sky2: '#f0a173', ground: '#d9b98f', ground2: '#c5a077', road: '#4d525e',
      decor: ['boat', 'palm', 'house', 'minaret'], accent: '#c25a2a',
      weather: 'dust', radio: { name: 'إذاعة طبرق', style: 'maqam' },
      challenge: { kind: 'coins', value: 20, label: 'اجمع 20 عملة' },
      story: 'صيدلية على كورنيش طبرق، الرف فاضي من أسبوع',
      voice: 'التراب بياكل الطريق، والكلاكس مش بيرجّع حاجة.',
      beat: { tag: 'الجمرك', text: 'وقفت على الجمرك، الراجل بص في الورق كله وقال لي اتفضل.' },
      curve: { amp: 1.0, f1: 0.009, f2: 0.022, seed: 3.1 }, hill: { amp: 500, f1: 0.007, seed: 4.2 } },

    { id: 'derna', name: 'درنة', country: 'ليبيا', target: 3550, tag: 'الجبل الأخضر',
      sky: '#c4e9ff', sky2: '#8ecdf0', ground: '#dcd3ae', ground2: '#c8bd94', road: '#464b58',
      decor: ['palm', 'house', 'boat', 'minaret'], accent: '#2f7d4f',
      weather: 'clear', radio: { name: 'راديو درنة', style: 'malouf' },
      challenge: { kind: 'near', value: 8, label: 'عدّي جنب 8 عربيات' },
      story: 'أهل درنة واقفين على البحر مستنيين الأكل',
      voice: 'الطريق لسه بيتصلّح، والأكل في الكراتين ورا.',
      curve: { amp: 1.6, f1: 0.012, f2: 0.028, seed: 5.5 }, hill: { amp: 900, f1: 0.009, seed: 3.7 } },

    { id: 'benghazi', name: 'بنغازي', country: 'ليبيا', target: 3800, tag: 'بنغازي القديمة',
      sky: '#ffdcae', sky2: '#eda36a', ground: '#ddc294', ground2: '#c9a97b', road: '#4c5059',
      decor: ['tower', 'palm', 'house', 'minaret'], accent: '#b5443a',
      weather: 'clear', radio: { name: 'إذاعة بنغازي', style: 'maqam' },
      challenge: { kind: 'combo', value: 6, label: 'اعمل كومبو 6' },
      story: 'مستشفى بنغازي، قسم الحضّانات مستني الدوا',
      voice: 'دخلت البلد والدنيا زحمة، والدوا في الكرتونة اللي ورا.',
      curve: { amp: 1.2, f1: 0.010, f2: 0.026, seed: 2.2 }, hill: { amp: 380, f1: 0.006, seed: 1.4 } },

    { id: 'misrata', name: 'مصراتة', country: 'ليبيا', target: 4050, tag: 'سوق مصراتة',
      sky: '#ffe0a8', sky2: '#ffb877', ground: '#f0cf96', ground2: '#dfba80', road: '#4a4e59',
      decor: ['palm', 'house', 'tower', 'minaret'], accent: '#d08b2a',
      weather: 'sun', radio: { name: 'راديو مصراتة', style: 'malouf' },
      challenge: { kind: 'nonitro', value: 0, label: 'من غير نيترو خالص' },
      story: 'مطبخ مصراتة بيوزّع أكل على البيوت',
      voice: 'المطبخ بيطبخ من الصبح، وأنا لسه على الطريق.',
      curve: { amp: 0.8, f1: 0.008, f2: 0.021, seed: 4.8 }, hill: { amp: 300, f1: 0.006, seed: 2.8 } },

    { id: 'tripoli', name: 'طرابلس', country: 'ليبيا', target: 4300, tag: 'المدينة القديمة',
      sky: '#d2f0ff', sky2: '#9ad6ee', ground: '#e9dab8', ground2: '#d6c49c', road: '#434955',
      decor: ['tower', 'palm', 'house', 'boat'], accent: '#2a6fb0',
      weather: 'clear', radio: { name: 'إذاعة طرابلس', style: 'andalus' },
      challenge: { kind: 'coins', value: 25, label: 'اجمع 25 عملة' },
      story: 'صيدلية في المدينة القديمة قافلة، وأهلها مستنيين الدوا',
      voice: 'المدينة القديمة شوارعها ضيقة، والعربية دي مش بتلف.',
      cross: true,
      curve: { amp: 1.5, f1: 0.011, f2: 0.030, seed: 3.9 }, hill: { amp: 320, f1: 0.006, seed: 1.1 } },

    { id: 'gabes', name: 'قابس', country: 'تونس', target: 4550, tag: 'واحة على البحر',
      sky: '#c8ecff', sky2: '#8fd0ee', ground: '#ead9b4', ground2: '#d9c39a', road: '#464b57',
      decor: ['palm', 'boat', 'house', 'minaret'], accent: '#3f8f4a',
      weather: 'clear', radio: { name: 'راديو قابس', style: 'malouf' },
      challenge: { kind: 'fuel', value: 35, label: 'اوصل والوقود 35% أو أكتر' },
      story: 'سوق قابس، البيوت مستنية الأكل',
      voice: 'الواحة بتفضل ورا، والبحر بيفضل على اليمين.',
      curve: { amp: 0.9, f1: 0.009, f2: 0.023, seed: 6.2 }, hill: { amp: 420, f1: 0.007, seed: 2.3 } },

    { id: 'sfax', name: 'صفاقس', country: 'تونس', target: 4800, tag: 'صفاقس العتيقة',
      sky: '#8fa8bd', sky2: '#6d879e', ground: '#c9c0a8', ground2: '#b0a68e', road: '#3d424f',
      decor: ['tower', 'palm', 'house', 'boat'], accent: '#7a5fa8',
      weather: 'rain', radio: { name: 'إذاعة صفاقس', style: 'malouf' },
      challenge: { kind: 'clean', value: 2, label: 'خبطتين بالكتير' },
      story: 'مستشفى صفاقس، قسم الأطفال مستني الدوا',
      voice: 'الدنيا بتمطر، والطريق بيلمع زي المراية.',
      curve: { amp: 1.3, f1: 0.010, f2: 0.027, seed: 1.8 }, hill: { amp: 260, f1: 0.005, seed: 3.4 } },

    { id: 'tunis', name: 'تونس', country: 'تونس', target: 5050, tag: 'باب الخضراء',
      sky: '#cdefff', sky2: '#93d3f0', ground: '#e8d8b6', ground2: '#d5c299', road: '#444a56',
      decor: ['tower', 'palm', 'house', 'minaret'], accent: '#c4485f',
      weather: 'clear', radio: { name: 'إذاعة تونس', style: 'malouf' },
      challenge: { kind: 'coins', value: 30, label: 'اجمع 30 عملة' },
      story: 'مطبخ باب الخضراء بيطبخ للناس، ومحتاج الأكل',
      voice: 'المدينة عالية، والكلاكس ماليه الشارع.',
      beat: { tag: 'مسافر معايا', text: 'شلت معايا واحد ماشي على الطريق، قال لي أنا كمان رايح نفس الناحية.' },
      curve: { amp: 1.1, f1: 0.009, f2: 0.025, seed: 4.1 }, hill: { amp: 300, f1: 0.006, seed: 2.6 } },

    { id: 'annaba', name: 'عنابة', country: 'الجزائر', target: 5300, tag: 'كورنيش عنابة',
      sky: '#d9f0ff', sky2: '#a0d2ee', ground: '#ecd9b2', ground2: '#d9c295', road: '#3f4552',
      decor: ['boat', 'palm', 'house', 'tower'], accent: '#1f7f9a',
      weather: 'clear', radio: { name: 'راديو عنابة', style: 'rai' },
      challenge: { kind: 'near', value: 10, label: 'عدّي جنب 10 عربيات' },
      story: 'مستشفى عنابة بيستنى الدوا من الصبح',
      voice: 'الكورنيش هنا طويل، والسما بتبدأ تصفّى.',
      curve: { amp: 1.4, f1: 0.011, f2: 0.029, seed: 5.0 }, hill: { amp: 620, f1: 0.008, seed: 1.6 } },

    { id: 'algiers', name: 'الجزائر', country: 'الجزائر', target: 5550, tag: 'القصبة',
      sky: '#e6dcff', sky2: '#b3a2e6', ground: '#e3cba6', ground2: '#d0b58a', road: '#454b57',
      decor: ['tower', 'house', 'palm', 'minaret'], accent: '#8a5fb0',
      weather: 'rain', radio: { name: 'إذاعة الجزائر', style: 'rai' },
      challenge: { kind: 'combo', value: 8, label: 'اعمل كومبو 8' },
      story: 'أهل القصبة مستنيين الأكل، والطريق طالع بيا',
      voice: 'القصبة طالعة، والعربية بتزحف.',
      cross: true,
      curve: { amp: 1.7, f1: 0.012, f2: 0.031, seed: 2.9 }, hill: { amp: 1100, f1: 0.010, seed: 4.4 } },

    { id: 'oran', name: 'وهران', country: 'الجزائر', target: 5800, tag: 'وهران البحر',
      sky: '#ffd9b0', sky2: '#f0a173', ground: '#d9b98f', ground2: '#c5a077', road: '#4d525e',
      decor: ['tower', 'boat', 'house', 'palm'], accent: '#c2622a',
      weather: 'sun', radio: { name: 'راديو وهران', style: 'rai' },
      challenge: { kind: 'coins', value: 35, label: 'اجمع 35 عملة' },
      story: 'عيادة في وهران، مريض واحد مستني الدوا',
      voice: 'وهران بتحيّي، والبحر بيلمع في الزجاج.',
      voiceLate: 'وهران بليل، والبحر لسه بيلمع في الزجاج.',
      curve: { amp: 1.0, f1: 0.009, f2: 0.024, seed: 3.3 }, hill: { amp: 340, f1: 0.006, seed: 2.0 } },

    { id: 'fes', name: 'فاس', country: 'المغرب', target: 6000, tag: 'فاس القديمة',
      sky: '#e8c79a', sky2: '#c99a68', ground: '#ddbf90', ground2: '#c6a774', road: '#4b4f5a',
      decor: ['minaret', 'house', 'palm', 'tower'], accent: '#a8763a',
      weather: 'clear', radio: { name: 'إذاعة فاس', style: 'shile' },
      challenge: { kind: 'speed', value: 25, label: 'امشي 25 ثانية فوق 120' },
      story: 'دار في فاس القديمة، الأكل خلص عندهم امبارح',
      voice: 'الأطلس ورايا، والرباط قربت.',
      beat: { tag: 'الطريق مقفول', text: 'الطريق من فاس كان مقفول، لفّيت من الجبل.' },
      curve: { amp: 1.5, f1: 0.010, f2: 0.028, seed: 6.6 }, hill: { amp: 950, f1: 0.009, seed: 5.1 } },

    { id: 'rabat', name: 'الرباط', country: 'المغرب', target: 6300, tag: 'أكدال',
      sky: '#e8e2ff', sky2: '#b8b0e8', ground: '#e6d5b4', ground2: '#d3c096', road: '#464c58',
      decor: ['tower', 'palm', 'boat', 'minaret'], accent: '#2f6f8f',
      weather: 'clear', radio: { name: 'إذاعة الرباط', style: 'shile' },
      challenge: { kind: 'clean', value: 1, label: 'خبطة واحدة بالكتير' },
      story: 'أكدال: المستشفى مستني الدوا، وعم حسين مستني',
      voice: 'عم حسين واقف على الباب. الشحنة كاملة.',
      curve: { amp: 1.4, f1: 0.011, f2: 0.030, seed: 5.0 }, hill: { amp: 700, f1: 0.008, seed: 4.9 } }
  ];

  AD.CITIES.forEach(function (c, i) {
    c.index = i;
    c.coinGoal = 10 + i * 2;
    c.hitGoal = Math.max(1, 5 - Math.floor(i / 4));
    /* الزمن المثالي للمرحلة: المسافة على 85% من أقصى سرعة العربية الأولى */
    c.par = c.target / (33 * 0.85);
    c.next = i + 1 < AD.CITIES.length ? AD.CITIES[i + 1].name : null;
  });

  /* ردود الناس حسب اللي عملته في الطريق */
  AD.REACTIONS = {
    celebrate: ['الناس استقبلوك بالزغاريد!', 'وصلت بدري والناس بتهلل', 'الشحنة كاملة والناس مبسوطة',
      'الأطفال جروا ورا العربية', 'حد فتح لك الطريق بإيده', 'الكل بيقول الله ينور', 'نزلوا يستلموا وهما بيضحكوا'],
    /* نفس الاحتفال بس من غير أي كلام عن الوقت — بتتختار لما المرحلة
       تكون اتقّيمت متأخرة، عشان الكارت ما يكدبش على اللاعب */
    finale: ['عم حسين استلم الدوا بإيده وقال الحمد لله', 'عم حسين كان واقف على الباب من الصبح',
      'الشحنة وصلت أكدال، وعم حسين مش عايز يسيب إيدك', 'قال لك: كملت الطريق كله، ربنا يكرمك',
      'عم حسين شاف الكراتين وقعد على أول كرسي', 'أهل أكدال نزلوا يستلموا وهما مش مصدقين'],
    celebrateLate: ['استلموا الشحنة والناس زغرطت', 'الكراتين نزلت والناس بتهلل',
      'الكل فرح بالشحنة اللي وصلت', 'الناس لمّت حوالين العربية وهما مبسوطين',
      'حد شال الكرتونة وقال: الحمد لله', 'الشحنة كاملة والناس بتهلل'],
    thanks: ['استلموا الشحنة وشكروك', 'وصلت في الوقت، شكرًا يا بطل', 'الشحنة وصلت والناس ارتاحت',
      'حد قال لك ربنا يكرمك', 'استلموا وقلبوا في الكراتين', 'مشيوا الشحنة على طول', 'قالوا لك كمّل بالسلامة'],
    waited: ['استلموا الشحنة وقالوا: كنا بنستنى بقالنا ساعة', 'الناس كانت قاعدة تستنى، وقاموا لما شافوا العربية',
      'استلموا وهما بيقولوا: الحمد لله، كنا خايفين', 'واحد قال: كنا مستنيينك من الصبح، بس المهم وصلت',
      'استلموا الشحنة وشكروا إنك كمّلت', 'قالوا لك: تعبت، اقعد اشرب حاجة'],
    sad: ['استنوا كتير... زعلوا منك', 'الوقت عدّى والناس قلقت', 'وصلت متأخر، الناس زعلانة',
      'حد بص في الساعة وقفل الباب', 'استلموا وهم ساكتين', 'واحد قال لك كنا خلصنا من زمان', 'خدوا الشحنة من غير كلام']
  };

  /* ردود المدن اللي ليها حدث في الطريق (جمرك، طريق مقفول، مسافر معايا).
     ممنوع فيها أي كلام عن الوقت أو عن الطريق — الحدث نفسه هو اللي بيقول كده. */
  AD.BEAT_REACTIONS = {
    celebrate: ['نزلوا يستلموا وهما بيضحكوا', 'الأطفال جروا ورا العربية', 'الكل بيقول الله ينور',
      'الناس لمّت حوالين العربية', 'شالوا الكراتين من إيدك على طول', 'واحد صوّر العربية وهي واقفة'],
    celebrateLate: ['استلموا الشحنة والناس بتهلل', 'شالوا الكراتين وهما بيضحكوا',
      'الناس لمّت حوالين العربية وهما مبسوطين', 'واحد صوّر العربية وهي بتتفرّغ',
      'الكراتين نزلت والكل مبسوط', 'استلموا وهما بيقولوا ربنا يكرمك'],
    thanks: ['استلموا الشحنة وشكروك', 'استلموا وقلبوا في الكراتين', 'مشيوا الشحنة على طول',
      'قالوا لك كمّل بالسلامة', 'حد قال لك ربنا يكرمك', 'خدوا الشحنة من إيدك'],
    waited: ['كانوا قاعدين يستنوا، وقاموا لما شافوا العربية', 'استلموا الشحنة وقالوا الحمد لله',
      'واحد قال: كنا بنستنى، بس المهم إنك وصلت', 'استلموا وقلبوا في الكراتين وهما مرتاحين',
      'شالوا الكراتين وهما بيقولوا ربنا يكرمك'],
    sad: ['استنوا كتير... زعلوا منك', 'وصلت متأخر، الناس زعلانة', 'حد بص في الساعة وقفل الباب',
      'استلموا وهم ساكتين', 'واحد قال لك كنا خلصنا من زمان', 'خدوا الشحنة من غير كلام']
  };

  /* كلام السواق قبل ما يتحرك — سبب الرحلة */
  AD.PROLOGUE = [
    'أنا سايق شحنة أكل ودوا من القاهرة للرباط.',
    'في آخر الطريق، في مستشفى أكدال، في واحد اسمه عم حسين مستني الدوا اللي في العربية دي.',
    'كل مدينة في السكة بتاخد نصيبها، والباقي بيمشي معايا لحد هناك.'
  ];

  /* ------------------------------------------------------------
     العربيات — 8، زي ما هي. الترقيات هي اللي بتخليك تكمل.
     ------------------------------------------------------------ */
  AD.CARS = [
    { id: 'lada', name: 'سيارة قديمة', cost: 0, top: 33, accel: 13, handling: 2.5, tank: 100,
      color: '#c8543a', dash: '#2b2320', desc: 'بداية متواضعة لكنها تصمد' },
    { id: 'taxi', name: 'تاكسي القاهرة', cost: 700, top: 36, accel: 15, handling: 3.0, tank: 106,
      color: '#e8b62a', dash: '#2a2a2a', desc: 'خفيف وسريع في الزحمة' },
    { id: 'pickup', name: 'بيك أب', cost: 1500, top: 39, accel: 16, handling: 2.9, tank: 132,
      color: '#3f7f6a', dash: '#22302b', desc: 'خزان كبير وطريق طويل' },
    { id: 'coupe', name: 'كوبيه رياضية', cost: 3000, top: 45, accel: 20, handling: 3.6, tank: 108,
      color: '#2f6bd8', dash: '#1e2433', desc: 'تحكم حاد وسرعة عالية' },
    { id: 'suv', name: 'دفع رباعي صحراوي', cost: 4500, top: 42, accel: 18, handling: 3.2, tank: 150,
      color: '#b5722e', dash: '#2d2620', desc: 'يبتلع الكثبان والحفر' },
    { id: 'limo', name: 'ليموزين الخليج', cost: 6000, top: 48, accel: 21, handling: 3.4, tank: 120,
      color: '#1f2a3c', dash: '#191d26', desc: 'فخامة على الطريق السريع' },
    { id: 'hyper', name: 'سيارة خارقة', cost: 9000, top: 55, accel: 25, handling: 4.2, tank: 124,
      color: '#8e3fd8', dash: '#241a33', desc: 'أسطورة الطرق العربية' },
    { id: 'legend', name: 'أسطورة الصحراء', cost: 14000, top: 62, accel: 30, handling: 4.8, tank: 140,
      color: '#d4322f', dash: '#2b1a1a', desc: 'لا شيء يوقفها' }
  ];

  AD.UPGRADES = [
    { id: 'engine', name: 'محرك', desc: 'سرعة قصوى وتسارع', max: 3, base: 320 },
    { id: 'grip', name: 'تحكم', desc: 'استجابة أوضح للتوجيه', max: 3, base: 280 },
    { id: 'tank', name: 'خزان', desc: 'وقود أكثر لكل جولة', max: 3, base: 300 }
  ];

  /* ------------------------------------------------------------
     الراديو — كل مدينة ليها أغنية. الألحان مولّدة في المتصفح،
     وكل نمط ليه مقام وإيقاع وآلات مختلفة.
     ------------------------------------------------------------ */
  AD.RADIO = {
    mahragan: { tempo: 108, scale: [0, 1, 4, 5, 7, 8, 11], root: 220, wave: 'square', color: '#ff7a3c', kick: 'four', desc: 'مهرجانات' },
    andalus:  { tempo: 84,  scale: [0, 1, 4, 5, 7, 8, 11], root: 196, wave: 'triangle', color: '#5fa8d8', kick: 'slow', desc: 'أندلسي' },
    dabke:    { tempo: 126, scale: [0, 2, 3, 5, 7, 8, 10], root: 208, wave: 'sawtooth', color: '#e0556f', kick: 'dabke', desc: 'دبكة' },
    maqam:    { tempo: 92,  scale: [0, 1, 4, 5, 7, 8, 11], root: 185, wave: 'triangle', color: '#b58a4a', kick: 'slow', desc: 'مقام' },
    khaliji:  { tempo: 100, scale: [0, 2, 4, 5, 7, 9, 11], root: 200, wave: 'triangle', color: '#3f9f8a', kick: 'khaliji', desc: 'خليجي' },
    shile:    { tempo: 76,  scale: [0, 2, 3, 5, 7, 9, 10], root: 175, wave: 'sine', color: '#c99a3f', kick: 'slow', desc: 'شيلة' },
    hijazi:   { tempo: 96,  scale: [0, 1, 4, 5, 7, 8, 10], root: 190, wave: 'triangle', color: '#3f9ec2', kick: 'khaliji', desc: 'حجازي' },
    electro:  { tempo: 122, scale: [0, 3, 5, 7, 10], root: 210, wave: 'square', color: '#a45fd8', kick: 'four', desc: 'إلكترونيك' },
    sudan:    { tempo: 88,  scale: [0, 2, 3, 7, 9, 10], root: 178, wave: 'triangle', color: '#c98a3f', kick: 'slow', desc: 'سوداني' },
    malouf:   { tempo: 90,  scale: [0, 1, 4, 5, 7, 8, 11], root: 188, wave: 'triangle', color: '#5a6fc0', kick: 'slow', desc: 'مالوف' },
    rai:      { tempo: 112, scale: [0, 1, 4, 5, 7, 9, 10], root: 205, wave: 'sawtooth', color: '#d8823f', kick: 'four', desc: 'راي' }
  };

  AD.WEATHER = {
    clear: { label: 'صافي', grip: 1.0, vis: 1.0 },
    rain:  { label: 'مطر', grip: 0.72, vis: 0.85 },
    dust:  { label: 'تراب', grip: 0.9, vis: 0.55 },
    sun:   { label: 'شمس قوية', grip: 1.0, vis: 0.95 }
  };

  AD.carById = function (id) {
    for (var i = 0; i < AD.CARS.length; i++) if (AD.CARS[i].id === id) return AD.CARS[i];
    return AD.CARS[0];
  };
  AD.upgradeCost = function (car, up, level) {
    return Math.round((up.base + car.cost * 0.06) * (level + 1));
  };
})();
