# Ms. Smith — 2:00 Demo Film v2（完整制作稿）

> 修正版：全程第一人称 · demo 中零旁白 · how 由功能字幕条承担 · 结尾拉远后旁白进场说 why/how/vision。
> 台词以英文为主（评委），逐句附中文释义；中文切换 beat 按设计保留中文。
> 数字（STEM 流失率）**待核实**，片中先用占位。

---

## 0. 总览

| 项 | 定 |
|---|---|
| 总长 | 2:00 |
| 视角 | 第一人称（你 = Sam），直到 Act 5 结尾镜头才第一次拉出 |
| 声音轨道 | ① 课堂人声（Ms. Smith + Sam）② SFX/环境 ③ 结尾旁白 ④ 音乐（Act 3 起淡入，Act 6 收满） |
| 旁白纪律 | Act 1–5 无任何画外解说；"how" 用功能字幕条（无声）；旁白只在拉远之后进场 |
| TTS | gpt-4o-mini-tts，每 beat 独立 `direction` 导演词；停顿用 `…` 和 `—` 写进台词 |

**配音分配（三个声部）**

| 角色 | 声音 | 说明 |
|---|---|---|
| Ms. Smith（老师） | `sage`（沿用现有） | 全片主声 |
| Sam（学生=你） | `ash`（建议，试听后定） | 睡醒的年轻学生 |
| 旁白（结尾） | **优先你自己录**；TTS 兜底用 Sam 同款声音+严肃导演词 | 彩蛋逻辑：旁白=长大的 Sam=做产品的人 |

---

## 1. 分幕脚本

### Act 1 — 醒来（0:00–0:14）

**b01 `wake-call`（0:00–0:05）**
- 画面：全黑。
- 声音：闷掉的课堂环境音（低通滤波）、粉笔声、一声轻鼾（SFX 文件，不走 TTS）。
- MS. SMITH（闷→渐清晰）：**"…Sam? … Sam."**（……Sam？……Sam。）
- 导演词：`A teacher gently waking a dozing student from across a quiet classroom. Soft, amused, unhurried. A long pause between the two calls; a smile in the second one.`
- 音频处理：TTS 出的 mp3 用 ffmpeg 低通做"闷"版，随睁眼交叉淡化到原声（命令见 §4）。

**b02 `wake-tease`（0:05–0:10）**
- 画面：**眨眼遮罩**两次（上下眼皮黑色圆弧遮罩，慢闭快开），画面由模糊到清晰：第一人称抬头——黑板、讲台、粉笔线稿风格的老师立在讲台前。
- MS. SMITH：**"Morning. …Good dream?"**（醒了？……梦做得好吗？）
- 导演词：`Dry, playful, very warm. A clear pause before "Good dream?", one eyebrow raised in the voice.`

**b03 `morph`（0:10–0:14）** — 无台词 beat
- 画面：老师线稿散成粉笔灰粒子 → 收拢成发光 orb。**停一拍**让 reveal 落地。
- SFX：粉笔灰簌簌声 + 低频暖嗡（orb 成形）。

### Act 2 — 课堂显形（0:14–0:22）

**b04 `reveal`（0:14–0:22）** — 无台词 beat
- 画面（依次，不同时）：orb 飞向右下角归位 → 黑板淡入真实产品 UI → 两只光标出现（Ms. Smith 光标带同色小旗"Ms. Smith"、你的光标带头像色小旗"You"）→ 左下角你的 memoji 头像弹入（自视小窗，视频通话式）。
- SFX：UI whoosh、两声轻 pop。音乐从这里极轻地进。

### Act 3 — 复习（0:22–0:34）

**b05 `recap-q`**
- SAM：**"Wait— …where were we?"**（等等——……我们刚才讲到哪了？）
- 导演词：`Just woke up. Sheepish, half a yawn inside "Wait", a beat of hesitation, rising intonation at the end.`

**b06 `recap-a`**
- MS. SMITH：**"Learning rate — how big a step the model dares to take. …Here, I'll catch you up."**（Learning rate——模型每一步敢迈多大。……来，我带你过一遍。）
- 画面：黑板内容**左栏→右栏依次加载**，Ms. Smith 光标跟着扫过、边讲边指（核心功能的暗预演）。
- 导演词：`Warm, brisk, completely forgiving. Light emphasis on "dares". Short pause before "Here".`

### Act 4 — 试验台大段（0:34–1:22，核心 50 秒）

**b07 `bench-expand`**
- MS. SMITH：**"Words stop helping right about here. …Let me show you."**（讲到这儿，光靠说没用了。……我做给你看。）
- 画面：Ms. Smith 光标从 orb 旁起飞 → 飞向试验台 → 点击：**老师色 ripple + orb 同步脉冲** → 试验台升起放大（expand）。
- 功能字幕条 ①：`The AI teacher drives the board through semantic tools — expand · preset · run`
- 导演词：`Leaning in. A conspiratorial pause before "Let me show you."`

**b08 `canyon-setup`**
- MS. SMITH：**"Same step size… new terrain. Watch the ball."**（一样的步长……换个地形。盯住小球。）
- 画面：点 `same-eta-canyon` 预设 → run → 小球走出 zigzag。
- 导演词：`Storytelling voice, slowing down. Suspense on "Watch the ball."`

**b09 `canyon-read`**
- MS. SMITH：**"See that zigzag? It's stable… just painfully slow."**（看到那个之字形了吗？它稳——就是慢得让人心疼。）
- 导演词：`Amused sympathy. Drag out "painfully" slightly.`

**b10 `eta-drag`**
- MS. SMITH：**"Push the step size up a touch… and the path tightens."**（把步长推一点点……路径就收紧了。）
- 画面：**Ms. Smith 拖 η 滑块**，重 run，轨迹变紧。
- 功能字幕条 ②：`One live board, shared by teacher and student`
- 导演词：`Speaking while doing; the ellipsis is the drag itself — leave real space there.`

**b11 `handoff`**
- MS. SMITH：**"Your turn. …Push eta as high as it will go. Go on — break something."**（该你了。……把 η 推到推不动为止。来吧——弄坏它。）
- 画面：Ms. Smith 光标退回 orb 边，**你的光标**移向滑块。两旗交接，对比自己说话。
- 功能字幕条 ③：`A real, hands-on bench — every run is simulated live`
- 导演词：`Mischievous, inviting. A grin on "break something."`

**b12 `break-try`**
- SAM（自言自语）：**"Okay… point one eight… point two two—"**（好……0.18……0.22——）
- 画面：你的光标拖 η 越过 0.2 → run → 小球飞出、轨迹炸开（barely-unstable）。SFX：升调音 + 崩裂声。
- 导演词：`Muttering to himself, concentrating. The sleepiness is gone. Cut off abruptly at the dash.`

**b13 `break-oops`**
- SAM：**"…oh. Oh no."**（……哦。完了。）
- 导演词：`A beat of silence first. Then sheepish, with a small laugh inside "Oh no."`

**b14 `rescue-read`**
- MS. SMITH（立刻接住）：**"There — you found the edge. Past point-two, the steepest direction just can't hold on."**（就是这儿——你撞到边界了。过了 0.2，最陡的方向就压不住了。）
- 画面：高亮环打在发散轨迹上（board_highlight）。
- 功能字幕条 ④：`She reads your bench state — and answers what YOU did`
- 导演词：`Delighted, catching him, zero blame. Emphasis on "you". Quick on the uptake — she saw it live.`

**b15 `rescue-fix`**
- MS. SMITH：**"Momentum to the rescue… — and that edge you hit? That's the stability boundary. You discovered it yourself."**（换动量法来救……——你刚撞到的那个边？那就是稳定边界。你自己发现的。）
- 画面：切 `momentum-rescue` 预设，小球稳稳滑到底。
- 导演词：`Quiet pride in the last sentence. Slow down on "yourself" and land it gently.`

**（可选 +6s）b15b/b15c `zh-switch`** — 时长紧先砍这里
- SAM：**"呃——这段能用中文再讲一遍吗？"**
- MS. SMITH（无缝切中文）：**"当然。你刚才撞到的就是稳定边界——η 一旦过了它，最陡的方向就再也压不住了。"**（配英文字幕）
- 导演词（Ms. Smith）：`Switch languages mid-class as if it is the most natural thing in the world. Same warmth, same pace.`

### Act 5 — 最后一句话（1:22–1:32）

**b16 `exit`**
- MS. SMITH（对你，也是对镜头）：**"Stuck again? …Just call me. — I'm always here."**（又卡住了？……叫我就好。——我一直在。）
- 画面：黑板开始擦净；**镜头全片第一次向后拉出**教室。音乐升起。
- 导演词：`Quiet, warm, slower than everything before. A real pause before "Just call me." The last three words almost a whisper, smiling.`

### Act 6 — 旁白收尾（1:32–2:00）

**b17 `outro-why`**
- 旁白：**"Nearly half of STEM students walk away in their first years. …Not because they aren't smart. Because when they got stuck — nothing stopped for them."**（近一半理工科学生在最初几年离开。……不是因为不聪明。是因为卡住的时候——没有任何东西为他们停下。）
- 画面：粉笔在擦净的黑板上写出数字（**数字待核**，占位 `≈50%*` + 角标注来源）。
- 导演词：`Measured, personal, quiet conviction. Deliberate pauses at the ellipsis and the dash. Not salesy — this is a memory.`

**b18 `outro-how`**
- 旁白：**"Everything you just watched is the real product: an AI teacher driving a live board and lab bench through semantic tools — reading every move you make."**（你刚看到的每一秒都是真实产品：一位 AI 老师通过语义工具驱动黑板和试验台——读得到你的每一步操作。）
- 画面：黑板上粉笔速写极简架构：orb → tools → board/bench。
- 导演词：`Matter-of-fact, a touch faster. This is the engineer speaking.`

**b19 `outro-vision`**
- 旁白：**"Ms. Smith. A teacher who stops for you. …And for the places that never had one — we're bringing a teacher there."**（Ms. Smith——一个会为你停下来的老师。……而那些从来没有过老师的地方——我们要把老师带过去。）
- 画面：继续拉远，一块黑板变千块在暗处次第亮起 → logo 定版。停两秒，收。
- 导演词：`Slow. Let the ellipsis breathe for a full second. The last clause is a promise, not a slogan.`

---

## 2. narration.json v2（可直接替换）

> 需要的管线改动见 §3：`scene` 枚举扩展、新增 `speaker` 与 `direction` 字段、空台词 beat 跳过 TTS。

```json
{
  "beats": [
    { "id": "wake-call",    "scene": "wake",   "speaker": "teacher",  "text": "…Sam? … Sam.", "direction": "A teacher gently waking a dozing student from across a quiet classroom. Soft, amused, unhurried. A long pause between the two calls; a smile in the second one.", "audio": null, "fallbackSeconds": 4.5, "holdAfterSeconds": 0.5 },
    { "id": "wake-tease",   "scene": "wake",   "speaker": "teacher",  "text": "Morning. …Good dream?", "direction": "Dry, playful, very warm. A clear pause before 'Good dream?', one eyebrow raised in the voice.", "audio": null, "fallbackSeconds": 2.5, "holdAfterSeconds": 1.0 },
    { "id": "morph",        "scene": "wake",   "speaker": "none",     "text": "", "direction": "", "audio": null, "fallbackSeconds": 3.5, "holdAfterSeconds": 0.5 },
    { "id": "reveal",       "scene": "reveal", "speaker": "none",     "text": "", "direction": "", "audio": null, "fallbackSeconds": 7.0, "holdAfterSeconds": 0.5 },
    { "id": "recap-q",      "scene": "recap",  "speaker": "student",  "text": "Wait— …where were we?", "direction": "Just woke up. Sheepish, half a yawn inside 'Wait', a beat of hesitation, rising intonation at the end.", "audio": null, "fallbackSeconds": 2.8, "holdAfterSeconds": 0.3 },
    { "id": "recap-a",      "scene": "recap",  "speaker": "teacher",  "text": "Learning rate — how big a step the model dares to take. …Here, I'll catch you up.", "direction": "Warm, brisk, completely forgiving. Light emphasis on 'dares'. Short pause before 'Here'.", "audio": null, "fallbackSeconds": 7.0, "holdAfterSeconds": 1.5 },
    { "id": "bench-expand", "scene": "bench",  "speaker": "teacher",  "text": "Words stop helping right about here. …Let me show you.", "direction": "Leaning in. A conspiratorial pause before 'Let me show you.'", "audio": null, "fallbackSeconds": 4.5, "holdAfterSeconds": 1.5 },
    { "id": "canyon-setup", "scene": "bench",  "speaker": "teacher",  "text": "Same step size… new terrain. Watch the ball.", "direction": "Storytelling voice, slowing down. Suspense on 'Watch the ball.'", "audio": null, "fallbackSeconds": 4.0, "holdAfterSeconds": 2.0 },
    { "id": "canyon-read",  "scene": "bench",  "speaker": "teacher",  "text": "See that zigzag? It's stable… just painfully slow.", "direction": "Amused sympathy. Drag out 'painfully' slightly.", "audio": null, "fallbackSeconds": 4.0, "holdAfterSeconds": 0.5 },
    { "id": "eta-drag",     "scene": "bench",  "speaker": "teacher",  "text": "Push the step size up a touch… and the path tightens.", "direction": "Speaking while doing; the ellipsis is the drag itself — leave real space there.", "audio": null, "fallbackSeconds": 4.5, "holdAfterSeconds": 1.0 },
    { "id": "handoff",      "scene": "bench",  "speaker": "teacher",  "text": "Your turn. …Push eta as high as it will go. Go on — break something.", "direction": "Mischievous, inviting. A grin on 'break something.'", "audio": null, "fallbackSeconds": 5.0, "holdAfterSeconds": 1.0 },
    { "id": "break-try",    "scene": "bench",  "speaker": "student",  "text": "Okay… point one eight… point two two—", "direction": "Muttering to himself, concentrating. The sleepiness is gone. Cut off abruptly at the dash.", "audio": null, "fallbackSeconds": 4.0, "holdAfterSeconds": 1.5 },
    { "id": "break-oops",   "scene": "bench",  "speaker": "student",  "text": "…oh. Oh no.", "direction": "A beat of silence first. Then sheepish, with a small laugh inside 'Oh no.'", "audio": null, "fallbackSeconds": 2.0, "holdAfterSeconds": 0.5 },
    { "id": "rescue-read",  "scene": "bench",  "speaker": "teacher",  "text": "There — you found the edge. Past point-two, the steepest direction just can't hold on.", "direction": "Delighted, catching him, zero blame. Emphasis on 'you'. Quick on the uptake — she saw it live.", "audio": null, "fallbackSeconds": 5.5, "holdAfterSeconds": 0.5 },
    { "id": "rescue-fix",   "scene": "bench",  "speaker": "teacher",  "text": "Momentum to the rescue… — and that edge you hit? That's the stability boundary. You discovered it yourself.", "direction": "Quiet pride in the last sentence. Slow down on 'yourself' and land it gently.", "audio": null, "fallbackSeconds": 7.0, "holdAfterSeconds": 1.0 },
    { "id": "exit",         "scene": "exit",   "speaker": "teacher",  "text": "Stuck again? …Just call me. — I'm always here.", "direction": "Quiet, warm, slower than everything before. A real pause before 'Just call me.' The last three words almost a whisper, smiling.", "audio": null, "fallbackSeconds": 5.0, "holdAfterSeconds": 3.0 },
    { "id": "outro-why",    "scene": "outro",  "speaker": "narrator", "text": "Nearly half of STEM students walk away in their first years. …Not because they aren't smart. Because when they got stuck — nothing stopped for them.", "direction": "Measured, personal, quiet conviction. Deliberate pauses at the ellipsis and the dash. Not salesy — this is a memory.", "audio": null, "fallbackSeconds": 9.0, "holdAfterSeconds": 0.5 },
    { "id": "outro-how",    "scene": "outro",  "speaker": "narrator", "text": "Everything you just watched is the real product: an AI teacher driving a live board and lab bench through semantic tools — reading every move you make.", "direction": "Matter-of-fact, a touch faster. This is the engineer speaking.", "audio": null, "fallbackSeconds": 8.0, "holdAfterSeconds": 0.5 },
    { "id": "outro-vision", "scene": "outro",  "speaker": "narrator", "text": "Ms. Smith. A teacher who stops for you. …And for the places that never had one — we're bringing a teacher there.", "direction": "Slow. Let the ellipsis breathe for a full second. The last clause is a promise, not a slogan.", "audio": null, "fallbackSeconds": 8.0, "holdAfterSeconds": 3.0 }
  ]
}
```

（可选中文 beat 两条，砍不砍到剪辑时定：）

```json
{ "id": "zh-ask",    "scene": "bench", "speaker": "student", "text": "呃——这段能用中文再讲一遍吗？", "direction": "Hesitant, a little embarrassed to ask. Natural Mandarin.", "audio": null, "fallbackSeconds": 2.5, "holdAfterSeconds": 0.2 },
{ "id": "zh-answer", "scene": "bench", "speaker": "teacher", "text": "当然。你刚才撞到的就是稳定边界——η 一旦过了它，最陡的方向就再也压不住了。", "direction": "Switch languages mid-class as if it is the most natural thing in the world. Same warmth, same pace. Natural Mandarin.", "audio": null, "fallbackSeconds": 6.0, "holdAfterSeconds": 0.5 }
```

## 3. 管线改动清单

1. **`remotion/narration.ts`**：`scene` 枚举改为 `wake | reveal | recap | bench | exit | outro`；beat schema 加 `speaker`（`teacher | student | narrator | none`）和 `direction`（string）。
2. **`scripts/generate-narration.mjs`**：
   - `VOICES` 改按 `speaker` 取：`teacher → sage`，`student → ash`（试听备选 `verse`/`echo`），`narrator → 你自己录音优先`，TTS 兜底同 student 声+严肃导演词。
   - `instructions` 改用每 beat 的 `direction` 字段（不再按 scene 共用）。
   - `text === ""` 的 beat 直接跳过 TTS（`morph`、`reveal` 是纯画面 beat）。
3. **停顿/犹豫的实现**：两层——台词里的 `…` 和 `—`（gpt-4o-mini-tts 对省略号和破折号的停顿响应很好），加 `direction` 里的显式指令（"a long pause between the two calls"）。**每 beat 只放一句话**，字幕同步机制不用动。
4. **b01 的"闷"声处理**：`ffmpeg -i wake-call.mp3 -af "lowpass=f=600,volume=0.8" wake-call-muffled.mp3`，视频里前 2/3 用闷版，睁眼时交叉淡化到原版（两个 `<Audio>` 交叉排即可）。
5. **新组件**：`EyelidWipe`（眨眼遮罩）、`TeacherFigure`（粉笔线稿老师 + 粒子散聚成 orb）、`CursorLayer`（双光标+名旗+ripple）、`FeatureChip`（功能字幕条，固定位、淡入停 3–4s 淡出，全片 4 次）、`ChalkOutro`（粉笔手写文字）、`BoardsField`（一变千黑板）。
6. **Act 3–4 的产品画面**：推荐**录真实 app 屏幕**（保证 b18 "everything is the real product" 成立），录屏喂给 Remotion `OffthreadVideo` 合成进课堂框里；光标名旗和 ripple 在 Remotion 层叠加。全 Remotion 重建是备选，工作量更大。

## 4. 待办

- [ ] 核实 STEM 流失数字，替换 `outro-why` 与黑板板书占位（NCES 2014-001 是常被引的源：48% 本科 STEM 入学者最终离开 STEM，"first year" 表述需要修正口径）。
- [ ] 试听 `ash` vs `verse` 定 Sam 的声音。
- [ ] 旁白：录你自己的声音，还是 TTS，定一个。
- [ ] 中文 beat（zh-ask/zh-answer）留否，等粗剪看时长。
- [ ] 录真实 app 的试验台操作素材（canyon 预设 → 拖 η → 学生拖爆 → momentum-rescue）。
