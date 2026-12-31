export const EXAMPLES = {
bn: `# বৃষ্টি কীভাবে হয়?
আকাশ থেকে বৃষ্টি পড়ে, কিন্তু এত পানি ওপরে যায় কীভাবে? চলো দেখি।

# পানিচক্র
[cycle: ☀️ সূর্য > 💨 বাষ্প > ☁️ মেঘ > 🌧️ বৃষ্টি]
সূর্য নদী আর সাগরের পানি গরম করে। পানি বাষ্প হয়ে ওপরে ওঠে। ঠান্ডা বাতাসে বাষ্প জমে মেঘ হয়। মেঘ ভারী হলে বৃষ্টি নামে, আর সব আবার শুরু হয়।

# পৃথিবীতে কত পানি?
[number: ৭১% | পৃথিবীর এতটা পানিতে ঢাকা]
পৃথিবীর প্রায় ৭১ শতাংশ পানিতে ঢাকা।

# কিন্তু সব পানি খাওয়া যায় না
[bar: 🌊 লোনা পানি ৯৭%; 🚰 মিঠা পানি ৩%]
এর মধ্যে লোনা পানি প্রায় ৯৭ ভাগ। মিঠা পানি মাত্র ৩ ভাগ।

# আমরা কী করতে পারি?
- 🚿 কল বন্ধ রাখি
- 🪣 বৃষ্টির পানি জমাই
- 🌳 গাছ লাগাই
দরকার না হলে কল বন্ধ রাখি। বৃষ্টির পানি জমাই। আর বেশি করে গাছ লাগাই।`,
en: `# Why is the sky blue?
Sunlight looks white, but it hides every colour. So why do we only see blue?

[flow: ☀️ Sunlight > 🌍 Air > 👁️ Your eyes]
Sunlight travels through space and hits the air. The air scatters it, and some of that light reaches your eyes.

# Blue bends more
[compare: 🔵 Blue light: short waves, scatters a lot | 🔴 Red light: long waves, passes through]
Blue light has short waves, so it scatters in every direction. Red light has long waves, so it mostly passes straight through.

# Remember
- ☀️ Sunlight has all colours
- 💨 Air scatters blue the most
- 🌅 At sunset, light crosses more air
Sunlight has all the colours. Air scatters blue the most. At sunset, light crosses more air, the blue is lost on the way, and we see red.`,
};
export const SAMPLE_TEXT = {
  bn: 'আজ সকালে আকাশটা খুব সুন্দর ছিল। আমি জানালার পাশে বসে চা খেলাম, আর দূরে পাখির ডাক শুনলাম।',
  en: 'This morning the sky was beautiful. I sat by the window with a cup of tea and listened to the birds far away.',
};
export const request = topic => `Write a script for a short animated explainer video about: ${topic}

Write in the same language as the topic. Reply with only the script, in a code block, in exactly this format:
- Separate scenes with one blank line. Use 5 to 7 scenes.
- A line starting with "# " is the heading (up to 6 words).
- A scene has at most one visual, on its own line, from this list:
[flow: ☀️ Name > ☁️ Name > 🌧️ Name]
[cycle: 🌊 Name > ☁️ Name > 🌧️ Name]
[bar: Name 40%; Name 25%]
[number: 71% | short label]
[compare: Side A: point, point | Side B: point, point]
[text: a formula or a few words]
[show: 🌞 Name + 🌍 Name]
[orbit: 🌍 Name > ☀️ Name]
or up to 5 list lines that each start with "- 🌱 Words".
- All other lines are spoken aloud: 1 to 4 short, simple sentences per scene.
- Say every on-screen name in the spoken lines, with the same word and in the same order.
- Only use facts and numbers you are sure about. The first scene asks a question, and the last one sums up.`;

// Starting points. All but the two samples are outlines to fill in, so they hold no facts of their own.
export const TEMPLATES = [
  { id: 'rain', name: 'বৃষ্টি কীভাবে হয়?', about: 'Sample lesson in Bangla', shape: 'wide', theme: 'rickshaw', source: EXAMPLES.bn },
  { id: 'sky', name: 'Why is the sky blue?', about: 'Sample lesson in English', shape: 'wide', theme: 'khata', voice: 'en-US-EmmaMultilingualNeural', source: EXAMPLES.en },
  { id: 'steps', name: 'ধাপে ধাপে শেখানো', about: 'Step-by-step tutorial', shape: 'wide', theme: 'board', source: `# কাজটি কীভাবে করব?
আজ আমরা একটি কাজ ধাপে ধাপে শিখব।

# তিনটি ধাপ
[steps: 📝 প্রস্তুতি > 🔧 কাজ > ✅ যাচাই]
প্রথমে প্রস্তুতি। এরপর মূল কাজ। শেষে যাচাই।

# যা মনে রাখতে হবে
- ⏱️ সময় নিন
- 🧰 সব হাতের কাছে রাখুন
সময় নিন, তাড়াহুড়া নয়। আর সব জিনিস হাতের কাছে রাখুন।` },
  { id: 'compare', name: 'দুটি জিনিসের তুলনা', about: 'Comparison', shape: 'square', theme: 'khata', source: `[question: কোনটি ভালো?]
দুটির মধ্যে কোনটি আপনার জন্য ভালো? চলুন মিলিয়ে দেখি।

# পাশাপাশি
[compare: প্রথমটি: সুবিধা, অসুবিধা | দ্বিতীয়টি: সুবিধা, অসুবিধা]
প্রথমটির সুবিধা আর অসুবিধা এখানে লিখুন। দ্বিতীয়টির কথাও একইভাবে লিখুন।

[highlight: আমার পরামর্শ]
সবশেষে আমার পরামর্শ এক বাক্যে লিখুন।` },
  { id: 'data', name: 'সংখ্যায় একটি গল্প', about: 'Data and charts', shape: 'wide', theme: 'rickshaw', source: `# সংখ্যাগুলো কী বলে?
এই ভিডিওতে কিছু সংখ্যা সহজ করে দেখব।

# তুলনা করি
[chart: প্রথম = 40; দ্বিতীয় = 25; তৃতীয় = 60]
প্রথম দলের সংখ্যা এখানে। দ্বিতীয় দল কম। তৃতীয় দল সবচেয়ে বেশি। নিজের আসল সংখ্যা বসিয়ে দিন।

[highlight: মূল কথা]
মূল কথাটি এক বাক্যে বলুন।` },
  { id: 'reel', name: 'ছোট রিল', about: 'Vertical video for social media', shape: 'tall', theme: 'rickshaw', source: `[question: আপনি কি জানতেন?]
আপনি কি জানতেন? এখানে চমকে দেওয়ার মতো একটি প্রশ্ন লিখুন।

[highlight: আসল উত্তর]
আসল উত্তর হলো, এখানে এক বা দুই বাক্যে লিখুন।

# শেষ কথা
[text: 👍 শেয়ার করুন]
ভালো লাগলে বন্ধুদের সাথে শেয়ার করুন।` },
  { id: 'fact', name: 'মজার তথ্য', about: 'Fact video', shape: 'square', theme: 'colorful', tune: 'kids', look: { place: 'corner', cap: { style: 'keyword' } }, source: `[question: এটা কি সত্যি?]
[set: in=bounce]
এটা কি সত্যি? এখানে তথ্যটি প্রশ্ন আকারে লিখুন।

[big: ১০০ | আসল সংখ্যাটি বসান]
[set: sound=pop]
আসল সংখ্যাটি এখানে বলুন।

[highlight: কেন এমন হয়]
কেন এমন হয়, তা সহজ করে এক বা দুই বাক্যে বলুন।` },
  { id: 'history', name: 'ইতিহাসের একটি ঘটনা', about: 'Historical event', shape: 'wide', theme: 'newspaper', tune: 'documentary', look: { clothes: 'formal', host: 'story' }, source: `# ঘটনাটির নাম
[art: :scroll: ইতিহাস]
ঘটনাটি কোথায় আর কখন ঘটেছিল, এখানে বলুন।

# কীভাবে শুরু
[steps: শুরু > মোড় > পরিণতি]
শুরু কীভাবে হলো। এরপর মোড় ঘুরল কোথায়। শেষে পরিণতি কী হলো।

[quote: একটি বিখ্যাত উক্তি]
এখানে উক্তিটি বলুন, আর কে বলেছিলেন তা জানান।

[highlight: আমরা কী শিখলাম]
আমরা কী শিখলাম, এক বাক্যে বলুন।` },
  { id: 'news', name: 'খবরের ব্যাখ্যা', about: 'News explainer', shape: 'wide', theme: 'corporate', look: { host: 'news', clothes: 'suit', hair: 'side', cap: { style: 'lesson' } }, source: `# খবরটি কী?
কী ঘটেছে, এক বা দুই বাক্যে বলুন।

# মূল তিনটি বিষয়
- কী হয়েছে
- কেন হয়েছে
- এখন কী হবে
প্রথমত, কী হয়েছে। দ্বিতীয়ত, কেন হয়েছে। তৃতীয়ত, এখন কী হবে।

[highlight: তথ্যসূত্র]
তথ্যসূত্র বলুন, যেন দর্শক নিজে যাচাই করতে পারেন।` },
  { id: 'motivation', name: 'অনুপ্রেরণার কথা', about: 'Motivational video', shape: 'tall', theme: 'minimal', tune: 'inspire', look: { avatar: false, cap: { style: 'animated', size: 1.2 } }, source: `[quote: ছোট পদক্ষেপও এগিয়ে যাওয়া]
[set: in=fade; out=dissolve; loop=float]
ছোট পদক্ষেপও এগিয়ে যাওয়া।

[art: :target: লক্ষ্য]
[set: in=zoom; out=dissolve]
নিজের লক্ষ্য ঠিক করুন, আর প্রতিদিন একটু একটু করে এগোন।

[text: আজই শুরু করুন]
[set: in=bounce; sound=chime]
আজই শুরু করুন।` },
  { id: 'story', name: 'ছোটদের গল্প', about: "Children's story", shape: 'wide', theme: 'cartoon', tune: 'kids', look: { host: 'cartoon', clothes: 'tshirt', hair: 'curly', cap: { style: 'karaoke' } }, source: `# এক যে ছিল পাখি
[art: :bird: পাখি]
[set: loop=float]
এক বনে ছিল ছোট্ট এক পাখি।

[show: :bird: পাখি + :fish: মাছ]
[set: in=bounce; sound=pop]
একদিন পাখি নদীর ধারে এক মাছ দেখতে পেল!

[art: :heart: বন্ধু]
[set: loop=pulse; sound=chime]
সেদিন থেকে তারা হলো বন্ধু। গল্প শেষ!` },
  { id: 'health', name: 'স্বাস্থ্য সচেতনতা', about: 'Health awareness', shape: 'wide', theme: 'infographic', tune: 'calm', look: { clothes: 'coat', host: 'pro', glasses: true }, source: `# বিষয়টি কেন জরুরি?
[art: :health: স্বাস্থ্য]
স্বাস্থ্য নিয়ে আজকের বিষয়টি কেন জরুরি, এখানে বলুন।

# যা করবেন, যা করবেন না
[compare: :check: করবেন: প্রথম কাজ, দ্বিতীয় কাজ | :cross: করবেন না: প্রথম ভুল, দ্বিতীয় ভুল]
করবেন যে কাজগুলো, সেগুলো বলুন। করবেন না এমন কাজও জানান।

[highlight: চিকিৎসকের পরামর্শ নিন]
সমস্যা হলে চিকিৎসকের পরামর্শ নিন।` },
  { id: 'tech', name: 'প্রযুক্তি সহজ করে', about: 'Technology', shape: 'wide', theme: 'vector', look: { host: 'pro', clothes: 'tshirt', hair: 'side', glasses: true, cap: { style: 'karaoke' } }, tune: 'corporate', source: `# প্রযুক্তিটি কী?
[art: :robot: প্রযুক্তি]
[set: cam=in]
এই প্রযুক্তি আসলে কী, এক বাক্যে বলুন।

# কীভাবে কাজ করে
[steps: :phone: ইনপুট > :computer: হিসাব > :check: ফলাফল]
[set: cam=focus; go=push]
প্রথমে ইনপুট আসে। তারপর হিসাব হয়। শেষে ফলাফল পাওয়া যায়।

# ভালো আর মন্দ
[compare: :check: সুবিধা: প্রথম, দ্বিতীয় | :warning: ঝুঁকি: প্রথম, দ্বিতীয়]
[set: go=zoom]
সুবিধা কী কী, বলুন। ঝুঁকি কোথায়, তা-ও বলুন।` },
  { id: 'product', name: 'পণ্যের পরিচয়', about: 'Product explanation', shape: 'square', theme: 'toon', look: { avatar: false, cap: { style: 'animated' } }, tune: 'inspire', source: `[question: এই ঝামেলা আপনারও হয়?]
[actor: রহিম | do=think; face=confused]
[set: presenter=off]
এই ঝামেলা কি আপনারও হয়? সমস্যাটি এখানে বলুন।

# সমাধান
[art: :gift: আমাদের পণ্য]
[set: cam=in; go=circle; sound=sparkle]
আমাদের পণ্য সমস্যাটি কীভাবে মেটায়, এখানে বলুন।

[highlight: আজই দেখুন]
[actor: রহিম | do=cheer; face=happy]
[set: go=zoom]
আজই দেখুন, আর কোথায় পাওয়া যাবে তা জানান।` },
  { id: 'cast', name: 'রিনার একদিন', about: 'Story with characters', shape: 'wide', theme: 'storybook', tune: 'story', look: { avatar: false, cap: { style: 'karaoke' } }, source: `# রিনার একদিন
[set: place=village; cam=follow]
[actor: রিনা | do=walk; from=-62; x=0; then=wave; face=happy]
রিনা নামে এক মেয়ে গ্রামে থাকে। আজ সে খুব খুশি।

[set: place=field; cam=drift; go=page]
[actor: রিনা | do=point; x=-20; look=right]
[actor: দাদা | do=stand; x=20; look=left]
মাঠে দাদার সাথে দেখা হলো। রিনা জিজ্ঞেস করল, এত গাছ কে লাগিয়েছে?

[morph: :sprout: চারা > :tree: গাছ]
[set: place=field; go=fade; sound=pop]
[actor: দাদা | do=talk; x=26; look=left]
দাদা বললেন, একদিন এগুলো ছোট চারা ছিল। যত্ন পেয়ে আজ বড় গাছ।

[set: place=field; when=evening; cam=out; go=page]
[actor: রিনা | do=cheer; x=-16; face=laughing]
[actor: দাদা | do=clap; x=16; look=left]
রিনা ঠিক করল, সে-ও একটা গাছ লাগাবে!` },
  { id: 'tutorial', name: 'কথাচিত্র শিখি', about: 'Tutorial: how to use this studio', shape: 'wide', theme: 'explainer', tune: 'learn', look: { clothes: 'shirt', shirt: '#2C9C95' }, source: `# কথাচিত্রে স্বাগতম
[set: face=happy; cam=in]
স্বাগতম! এক মিনিটে শিখে নাও, কীভাবে ভিডিও বানাতে হয়।

# তিনটি ধাপ
[steps: :pencil: লেখো > :book: দেখো > :camera: বানাও]
[set: cam=focus; go=push]
প্রথমে স্ক্রিপ্ট লেখো। তারপর স্টোরিবোর্ড দেখো। শেষে ভিডিও বানাও।

# দৃশ্য আলাদা করো
[text: একটি ফাঁকা লাইন]
[set: go=wipe]
দুটি দৃশ্যের মাঝে একটি ফাঁকা লাইন রাখো।

# ছবি আসে কথার সাথে
[show: :sun: সূর্য + :cloud: মেঘ + :rain: বৃষ্টি]
[set: cam=focus; go=push; sound=pop]
যে নাম বলবে, তখনই সেটা আসবে। সূর্য, মেঘ, আর বৃষ্টি।

[highlight: বানানোর আগে Check চাপো]
[set: go=circle; sound=ding; cam=out]
বানানোর আগে চেক চাপো। ভুল থাকলে সেটা দেখিয়ে দেবে।` },
];
