import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const app=initializeApp(firebaseConfig), db=getDatabase(app), auth=getAuth(app);
const $=id=>document.getElementById(id);
const soloQuestions=[
 {icon:"😂",q:"لو صحيتِ لقيتي نفسك مشهورة فجأة، أول حاجة هتعمليها إيه؟",a:["أعمل نفسي متعودة على الشهرة 😎","أدور على اللي يصورني من أحسن زاوية 😂","أستخبى من الكاميرات وأعيش براحتي"],fun:"واضح إن النجومية مستنياكي!"},
 {icon:"🍕",q:"لو قدامك بيتزا كبيرة ومحدش شايفك… هتعملي إيه؟",a:["أقسمها وأشارك الناس","أقول دي بتاعتي ومحدش يقرب 😂","آكل حتة وأسيب الباقي لبعدين"],fun:"البيتزا كشفت شخصيتك 😂"},
 {icon:"🦸‍♀️",q:"لو عندك قوة خارقة ليوم واحد، تختاري إيه؟",a:["أطير وألف الدنيا","أوقف الوقت وأنام شوية","أعرف أفكار الناس"],fun:"اختيار جامد يا هالة!"},
 {icon:"💗",q:"لو جالك جواب من شخص بيحبك، تحبي تلاقي جواه إيه؟",a:["كلام حلو من القلب","ذكريات وصور حلوة","وعد بحاجة جميلة جاية"],fun:"فيه ناس بتعرف تفرّح القلب بكلمتين."},
 {icon:"🎁",q:"اختاري صندوق المفاجأة اللي يشدك أكتر",a:["صندوق ورد 🌹","صندوق شوكولاتة 🍫","صندوق فيه جواب سرّي 💌"],fun:"المفاجآت الحلوة لسه جاية!"},
 {icon:"🌙",q:"لو يومك كان متعب، إيه أكتر حاجة ممكن تحسّنك؟",a:["كلمة حلوة واهتمام","خروجة خفيفة وضحك","وقت هادي لنفسي"],fun:"تستاهلي أيام خفيفة على قلبك."},
 {icon:"💌",q:"رسالة صغيرة ليكي: إنتِ تستاهلي إيه؟",a:["فرحة من غير سبب","حد يسمعني ويفهمني","كل الحاجات الحلوة سوا"],fun:"الإجابة الصح: كل الحاجات الحلوة!"}
];
let mode="solo",roomId=null,playerId=null,playerName="هالة",questions=[],index=0,score=0,answered=false,roomUnsub=null;
const panels=["entryPanel","gamePanel","roomPanel","endingPanel"];
function show(id){panels.forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("soloBtn").onclick=()=>{mode="solo";$("soloBtn").classList.add("selected");$("duoBtn").classList.remove("selected");$("roomControls").classList.add("hidden");$("startSolo").classList.remove("hidden")};
$("duoBtn").onclick=()=>{mode="duo";$("duoBtn").classList.add("selected");$("soloBtn").classList.remove("selected");$("roomControls").classList.remove("hidden");$("startSolo").classList.add("hidden")};
function getName(){return $("playerName").value.trim()||"لاعب"}
function newPlayerId(){return auth.currentUser.uid}
async function ensureAuth(){if(!auth.currentUser)await signInAnonymously(auth);playerId=newPlayerId()}
function renderQuestion(){
 answered=false;$("feedback").textContent="";$("nextQuestion").classList.add("hidden");
 const q=questions[index];$("stageLabel").textContent=`المرحلة ${index+1} من ${questions.length}`;$("gameTitle").textContent=index<3?"تحديات وضحك":"مفاجآت من القلب";$("questionIcon").textContent=q.icon;$("questionText").textContent=q.q;$("score").textContent=score;$("progressBar").style.width=`${index/questions.length*100}%`;
 $("answers").innerHTML="";
 q.a.forEach((answer,i)=>{const b=document.createElement("button");b.className="answer";b.textContent=answer;b.onclick=()=>chooseAnswer(i,b);$("answers").appendChild(b)});
}
async function chooseAnswer(i,btn){
 if(answered)return;answered=true;[...$("answers").children].forEach(b=>b.disabled=true);btn.classList.add("correct");score+=10;$("score").textContent=score;
 const q=questions[index];$("feedback").textContent=q.fun;$("nextQuestion").classList.remove("hidden");
 if(roomId){try{await set(ref(db,`rooms/${roomId}/answers/${playerId}/${index}`),{answer:i,text:q.a[i],name:playerName,at:Date.now()})}catch(e){toast("تعذر حفظ الإجابة: "+e.message)}}
}
function next(){index++;if(index>=questions.length){$("progressBar").style.width="100%";show("endingPanel");if(roomId)update(ref(db,`rooms/${roomId}/players/${playerId}`),{finished:true,score});return}renderQuestion()}
$("nextQuestion").onclick=next;
function startSolo(){roomId=null;questions=[...soloQuestions];index=0;score=0;show("gamePanel");renderQuestion()}
$("startSolo").onclick=()=>{playerName=getName();startSolo()};
$("leaveGame").onclick=()=>{if(roomUnsub)roomUnsub();roomId=null;show("entryPanel")};
$("replay").onclick=()=>{if(roomId)roomId=null;startSolo()};
function randomCode(){return Math.random().toString(36).slice(2,8).toUpperCase()}
async function createRoom(){
 playerName=getName();$("entryNotice").textContent="بنجهز الغرفة…";
 try{await ensureAuth();let code=randomCode();let roomRef=ref(db,`rooms/${code}`);let snap=await get(roomRef);while(snap.exists()){code=randomCode();roomRef=ref(db,`rooms/${code}`);snap=await get(roomRef)}
 await set(roomRef,{createdAt:Date.now(),status:"waiting",host:playerId,players:{[playerId]:{name:playerName,joinedAt:Date.now(),finished:false}}});
 roomId=code;$("roomCodeDisplay").textContent=code;show("roomPanel");watchRoom();
 }catch(e){$("entryNotice").textContent="حصلت مشكلة: "+e.message;toast("راجع إعدادات Firebase")}
}
async function joinRoom(){
 playerName=getName();const code=$("roomCode").value.trim().toUpperCase();if(code.length!==6){toast("اكتبي كود الغرفة المكوّن من 6 حروف");return}
 try{await ensureAuth();const roomRef=ref(db,`rooms/${code}`),snap=await get(roomRef);if(!snap.exists()){toast("الكود مش موجود، اتأكدي منه");return}
 roomId=code;await update(ref(db,`rooms/${code}/players/${playerId}`),{name:playerName,joinedAt:Date.now(),finished:false});$("roomCodeDisplay").textContent=code;show("roomPanel");watchRoom()
 }catch(e){toast("تعذر الدخول: "+e.message)}
}
function watchRoom(){
 if(roomUnsub)roomUnsub();
 roomUnsub=onValue(ref(db,`rooms/${roomId}`),snap=>{const data=snap.val();if(!data)return;const players=Object.values(data.players||{});$("roomStatus").textContent=players.length>=2?"اللاعبين وصلوا! جاهزين؟ ❤️":`في انتظار اللاعب التاني… (${players.length}/2)`;$("startDuo").classList.toggle("hidden",players.length<2||data.status==="playing");if(data.status==="playing"&&$("roomPanel").classList.contains("hidden")===false){startDuoGame()}});
}
async function startDuoGame(){
 questions=[...soloQuestions];index=0;score=0;show("gamePanel");renderQuestion();if(roomId)await update(ref(db,`rooms/${roomId}`),{status:"playing",startedAt:Date.now()});
}
$("createRoom").onclick=createRoom;$("joinRoom").onclick=joinRoom;
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(roomId);toast("اتنسخ الكود 💗")}catch{toast("الكود: "+roomId)}};
$("startDuo").onclick=startDuoGame;
(async()=>{try{await ensureAuth()}catch(e){$("entryNotice").textContent="فعّلي تسجيل الدخول المجهول من Firebase Authentication ثم حدّثي الصفحة."}})();
