// 只验证唯一正式版 V2.0.3 的网页静态资源及服务器脚本。
// 本检查不访问 Cloudflare、Notion，也不修改任何外部数据。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const site=path.resolve('site');
const required={
 'index.html':60000, '_worker.js':18000, '_routes.json':20,
 'manifest.webmanifest':150, 'icon-192.png':10000, 'icon-512.png':50000,
 'robots.txt':10, '.well-known/assetlinks.json':120
};
for(const [name,minBytes] of Object.entries(required)){
 const p=path.join(site,name);
 if(!fs.existsSync(p)||fs.statSync(p).size<minBytes)throw Error(`必需文件缺失或异常: ${name}`);
}
const html=fs.readFileSync(path.join(site,'index.html'),'utf8');
const worker=fs.readFileSync(path.join(site,'_worker.js'),'utf8');
for(const name of ['WUXIE_RELEASE_V203_BASE_V202','id="record-editor"','id="income-total"','id="budget-total"','id="sync-notion-now"',"/api/state","/api/goals","/api/pains"]){
 if(!(html+worker).includes(name))throw Error(`关键功能不存在: ${name}`);
}
for(const name of ['Cf-Access-Jwt-Assertion','CF_ACCESS_AUD','NOTION_TOKEN','NOTION_GOALS_SOURCE_ID','NOTION_PAINS_SOURCE_ID']){
 if(!worker.includes(name))throw Error(`访问保护或云端绑定缺失: ${name}`);
}
// 用户界面只显示名称及分类层级；内部编号仍由原有后端管理。
for(const name of ['id="category-parent"','function categoryOptions(','function goalPath(','function underGoalCategory(','function painPath(','function applyGoalCategories(','let title=cardName(p.n.name);']){
 if(!html.includes(name))throw Error(`分类层级功能不存在: ${name}`);
}
if(html.includes('id="category-code"')||html.includes('id="category-code-row"')||html.includes("category.code+' · '+category.name"))throw Error('用户界面不应显示分类编号');
for(const name of ['numberGoalCategories','CATEGORY_PREFIX','function goalCategory(','function changeCategory(']){
 if(!worker.includes(name))throw Error(`底层分类关系功能不存在: ${name}`);
}
if(html.includes('new-goal-branch')||html.includes('沿用预算归属'))throw Error('新增目标不应再要求单独预算归属');
if(!html.includes("{category,name,budget,note}")||!worker.includes('function budgetBranchForCategory('))throw Error('所属分类单选登记功能缺失');
const classifySource=worker.slice(worker.indexOf('function budgetBranchForCategory('),worker.indexOf('function requireCategory('));
const classify=vm.runInNewContext(classifySource+';budgetBranchForCategory');
const sampleCategories=[{id:'G002',parent:'V1.8'},{id:'sub',parent:'G002'},{id:'deep',parent:'sub'},{id:'G003',parent:'V1.8'},{id:'other',parent:'V1.8'}];
if(classify('deep',sampleCategories)!=='G002'||classify('G003',sampleCategories)!=='G003'||classify('other',sampleCategories)!=='G001'||classify('V1.8',sampleCategories)!=='G001')throw Error('所属分类推导财务归属失败');
for(const name of ['id="wealth-freedom"','function renderFinancialDashboard(','categoryTotals'])if(!html.includes(name))throw Error('财务汇总页面缺失: '+name);
if(html.includes("['启动期','储备期'"))throw Error('不应再生成旧现金阶段');
const financeSource=worker.slice(worker.indexOf('function financeKindForCategory('),worker.indexOf('function requireCategory('));
const finance=vm.runInNewContext("const GOAL_ROOT='V1.8';"+financeSource+';({financeKindForCategory,financialSummary})');
const financialCategories=[{id:'G001',parent:'V1.8'},{id:'job',parent:'G001'},{id:'G002',parent:'V1.8'},{id:'food',parent:'G002'},{id:'G003',parent:'V1.8'},{id:'other',parent:'V1.8'},{id:'sub',parent:'other'}];
const financialRows=[{category:'G001',budget:1000000000,actual:null},{category:'job',budget:100,actual:90},{category:'food',budget:50,actual:20},{category:'G003',budget:30,actual:10},{category:'sub',budget:15,actual:5},{category:'V1.8',budget:5,actual:null}].map(g=>({...g,financeKind:finance.financeKindForCategory(g.category,financialCategories)}));
const result=finance.financialSummary(financialRows,financialCategories);
if(result.plannedIncome!==1000000100||result.plannedExpense!==100||result.actualIncome!==90||result.actualExpense!==35||result.wealthFreedom!==55||result.categoryTotals.G001.plannedIncome!==1000000100||result.categoryTotals.other.plannedExpense!==15||result.categoryTotals['V1.8'].plannedExpense!==100)throw Error('财务分类递归汇总失败');
const labelSource=html.slice(html.indexOf('function goalAmountLabels('),html.indexOf('function updateNewGoalAmountLabel('));
const labelsFor=vm.runInNewContext(labelSource+';goalAmountLabels');
for(const category of ['G001','job','G002','food','G003','other','sub','V1.8']){
 const labels=labelsFor(category,financialCategories),income=finance.financeKindForCategory(category,financialCategories)==='income';
 if(labels.planned!==(income?'计划收入（元）':'计划支出（元）')||labels.actual!==(income?'实际收入（元）':'实际支出（元）'))throw Error('分类金额标签与后端口径不一致: '+category);
}
if(!html.includes("goalCategory.addEventListener('change',updateEditorAmountLabels)")||!html.includes("el('new-goal-category').addEventListener('change',updateNewGoalAmountLabel)"))throw Error('缺少分类切换时的动态金额标签');
for(const name of ['function normalizePainLevel(','linkTargets','痛点等级固定为刚需、软需、无需'])if(!worker.includes(name))throw Error('痛点等级或关联功能缺失: '+name);
for(const name of ['function painLinkTargets(','function painLinkLabel(','for(const goal of painLinkTargets(cloudSnapshot))appendLink'])if(!html.includes(name))throw Error('关联目标列表缺失: '+name);
const normalizeSource=worker.slice(worker.indexOf('function normalizePainLevel('),worker.indexOf('function numberGoalCategories('));
const normalize=vm.runInNewContext("const PAIN_LEVELS=new Map([['P0','P0 刚需'],['P1','P1 软需'],['P2','P2 无需']]);const TIER_NAMES={L0:'P0 生存保障',L1:'P1 经济与职业安全',L2:'P2 健康与生活'};const defaultPainParent=id=>id==='L0'?'P0':'P1';"+normalizeSource+';normalizePainLevel');
const legacy=[{id:'L0',name:'生存保障(刚需)',parent:'P0'},{id:'L2',name:'过多欲望（无需）',parent:'P1'},{id:'child',name:'旧分类',parent:'L0'}];
if(normalize('P0 生存保障',legacy)!=='P0'||normalize('CAT:P2',legacy)!=='P2'||normalize('CAT:L2',legacy)!=='P2'||normalize('CAT:child',legacy)!=='P0'||normalize('软需',legacy)!=='P1')throw Error('历史痛点等级归并错误');
const amountSource=html.match(/function formatWan\(amount\)\{[\s\S]*?\n\}/)?.[0];
if(!amountSource)throw Error('金额格式函数缺失');
const formatAmount=vm.runInNewContext(amountSource+';formatWan');
for(const [amount,expected] of [[0,"0 元"],[0,"0 元"],[-30,"-30 元"],[30,"30 元"],[-9999.99,"-9,999.99 元"],[9999,"9,999 元"],[10000,"1 万"],[-10000,"-1 万"],[30000,"3 万"],[8180700,"818.07 万"],[0.01,"0.01 元"]])if(formatAmount(amount)!==expected)throw Error('金额单位格式错误: '+amount);
for(const [amount,expected] of [[100000000,"1 亿"],[1000530000,"10.0053 亿"],[-1000530000,"-10.0053 亿"],[99990000,"9,999 万"],[9999,"9,999 元"],[-30,"-30 元"],[0,"0 元"],[10000,"1 万"]])if(formatAmount(amount)!==expected)throw Error('元万亿单位错误: '+amount);
const incomeTitleSource=html.slice(html.indexOf('function incomeCategoryTitle('),html.indexOf('function renderFinancialDashboard('));
const incomeTitle=vm.runInNewContext(incomeTitleSource+';incomeCategoryTitle');
if(incomeTitle([{id:'G001',name:'搞钱计划'}])!=='搞钱计划'||incomeTitle([])!=='收入计划'||!html.includes("el('income-title').textContent=cardName(incomeCategoryTitle(activeHierarchy?.goals||[]))"))throw Error('收入卡片未随分类名称同步');
for(const name of ['bindRegisterDrag(','markRegisterCard(','pointercancel','registerRank','/api/register-order/'])if(!html.includes(name))throw Error('登记簿拖动排序缺失: '+name);
const moveSource=worker.slice(worker.indexOf('function moveRegisterId('),worker.indexOf('async function saveRegisterOrder('));
const moveId=vm.runInNewContext(moveSource+';moveRegisterId');
if(JSON.stringify(moveId(['a','hidden','b','c'],'a','c',true))!==JSON.stringify(['hidden','b','c','a'])||JSON.stringify(moveId(['a','hidden','b','c'],'c','a',false))!==JSON.stringify(['c','a','hidden','b']))throw Error('拖动排序错误');
let invalidRejected=false;try{moveId(['a','b'],'a','missing',false)}catch{invalidRejected=true}if(!invalidRejected)throw Error('无效排序未拒绝');
if(!worker.includes("REGISTER_ORDER_CODE='CAT:REGISTER-ORDER'")||!worker.includes('registerOrderRows(pains')||!worker.includes('registerOrderRows(goals'))throw Error('Notion 排序持久化缺失');
const registerSource=worker.slice(worker.indexOf('const REGISTER_MODES='),worker.indexOf('async function saveRegisterOrder('));
const reg=vm.runInNewContext(registerSource+';({sortRegisterRows,planRegisterRanks,registerNeedsSync})');
const sampleRows=[{id:'a',name:'B',createdAt:'2026-01-01',budget:10,actual:2,registerOrder:1024},{id:'b',name:'A',createdAt:'2026-02-01',budget:null,actual:9,registerOrder:2048},{id:'c',name:'C',createdAt:'2025-01-01',budget:5,actual:null,registerOrder:3072}];
for(const [mode,expected] of [['name-asc','b,a,c'],['created-desc','b,a,c'],['amount-asc','c,a,b'],['amount-desc','a,c,b'],['actual-desc','b,a,c']])if(reg.sortRegisterRows(sampleRows,mode).map(r=>r.id).join()!==expected)throw Error('排序规则错误: '+mode);
const desired=reg.sortRegisterRows(sampleRows,'name-asc');const changes=reg.planRegisterRanks(desired);for(const x of changes)x.row.registerOrder=x.rank;if(reg.registerNeedsSync(desired,'name-asc'))throw Error('排序值未持久化到同一顺序');
if(!html.includes('id="goal-register-sort"')||!html.includes('id="pain-register-sort"')||!worker.includes("'登记排序':{number:rank}"))throw Error('Notion 双端排序缺失');
for(const name of ['<dialog id="goal-entry"','<dialog id="pain-entry"','function appendRegisterAddCard(','appendRegisterAddCard(el(\'register\'),\'goal\')','appendRegisterAddCard(target,\'pain\')','entry.showModal()'])if(!html.includes(name))throw Error('末尾新增卡片功能缺失: '+name);
for(const name of ['id="entry-actions"','id="open-goal-entry"','id="open-pain-entry"','<details id="pain-entry"','<details class="subheader" id="goal-entry"'])if(html.includes(name))throw Error('不应保留旧登记入口: '+name);
for(const name of ['id="goal-category-dropdown"','id="goal-filter-menu"','function renderGoalFilterMenu(','function flattenGoalCategories(','category-menu-edit','category-menu-add'])if(!html.includes(name))throw Error('分类下拉管理缺失: '+name);
for(const name of ['id="goal-tree-manager"','id="goal-category-list"','id="goal-root-rename"','id="goal-category-add"'])if(html.includes(name))throw Error('旧分类管理区不应保留: '+name);
const flattenSource=html.slice(html.indexOf('function flattenGoalCategories('),html.indexOf('function setGoalFilterMenu('));
const flatten=vm.runInNewContext(flattenSource+';flattenGoalCategories');
const treeRows=flatten([{id:'a',parent:'root'},{id:'b',parent:'a'},{id:'c',parent:'root'}],'root');
if(treeRows.map(x=>x.category.id+':'+x.depth).join()!=='a:0,b:1,c:0')throw Error('分类下拉层级错误');
const localeRows=JSON.parse(html.match(/const UI_ROWS=(\[[^\n]+\]);/)?.[1]||'[]');
const localeCodes=JSON.parse(html.match(/const UI_LANGS=(\[[^\n]+\]);/)?.[1]||'[]');
if(localeCodes.join()!=='zh-CN,zh-TW,en,ja,ko,fr,de,es'||localeRows.length<100||localeRows.some(row=>row.length!==8||row.some(value=>!value)))throw Error('八语言词典不完整');
if(!html.includes('id="language-switch"')||!html.includes('localizeStaticUI();')||!html.includes("wrapper.textContent=ui(label)")||!html.includes("ui(next.planned)"))throw Error('语言切换或动态表单翻译缺失');
const cardSource=html.slice(html.indexOf('const CARD_LABELS='),html.indexOf('function uiCount('));
const card=vm.runInNewContext("const UI_LANGS=['zh-CN','zh-TW','en','ja','ko','fr','de','es'];const UI_LANG='en';"+cardSource+';({installCardTranslations,cardName})');
card.installCardTranslations([['测试目标','測試目標','Test goal','テスト目標','테스트 목표','Objectif test','Testziel','Objetivo de prueba']]);
if(card.cardName('测试目标')!=='Test goal'||card.cardName('測試目標')!=='Test goal'||card.cardName('改名后的目标')!=='改名后的目标')throw Error('卡片显示翻译错误');
const savedSource=worker.slice(worker.indexOf('function cardTranslationRows('),worker.indexOf('async function state('));
const readCards=vm.runInNewContext("const readPlain=p=>p?.text||'';"+savedSource+';cardTranslationRows');
const sampleCard=['测试目标','測試目標','Test goal','テスト目標','테스트 목표','Objectif test','Testziel','Objetivo de prueba'];
const metaCard={properties:{'卡片译文':{text:JSON.stringify([sampleCard])}}};
if(readCards(metaCard,null,['测试目标']).length!==1||readCards(metaCard,null,['改名后的目标']).length!==0)throw Error('陈旧或非活动译文不应进入快照');
for(const key of ['installCardTranslations(data.cardTranslations)','goalPath(n,true)','esc(cardName(p.name))','let title=cardName(p.n.name)','name=field(\'名称\',document.createElement(\'input\'),item.name)','translateRemainingCards(false)'])if(!html.includes(key))throw Error('卡片翻译或原文编辑缺失: '+key);
for(const key of ['function linkedGoalAddButton(','linkedGoalAddButton(p.id)','linkedGoalAddButton(item.id,created=>','context.onCreated?.(createdGoal)','goalEntryContext=context'])if(!html.includes(key))throw Error('痛点新增关联目标入口缺失: '+key);
if(html.includes('id="pain-select-goal"')||html.includes("el('pain-select-goal')"))throw Error('旧选择已有目标入口未移除');
const newRelationSource=worker.slice(worker.indexOf('function newGoalPainRelation('),worker.indexOf('async function createGoal('));
const newRelation=vm.runInNewContext("const PAIN_FIELDS={relation:'对应目标'};"+newRelationSource+';newGoalPainRelation');
const testPain=[{id:'P001',pageId:'pain-page-id',links:['G002-01']}],dualSchema={'对应痛点':{type:'relation',relation:{type:'dual_property',dual_property:{synced_property_name:'对应目标'}}}};
if(JSON.stringify(newRelation({painId:'P001'},testPain,dualSchema))!==JSON.stringify({relation:[{id:'pain-page-id'}]})||newRelation({},testPain,dualSchema)!==null)throw Error('新目标双向关联错误');
let rejectedMissingPain=false;try{newRelation({painId:'P999'},testPain,dualSchema)}catch{rejectedMissingPain=true}if(!rejectedMissingPain)throw Error('无效痛点不能创建关联目标');
let rejectedOneWay=false;try{newRelation({painId:'P001'},testPain,{'对应痛点':{type:'relation',relation:{type:'single_property'}}})}catch{rejectedOneWay=true}if(!rejectedOneWay||!worker.includes("props['对应痛点']=painRelation"))throw Error('必须使用双向 Notion Relation');
if(!html.includes("el('mapped-goal-add').append(linkedGoalAddButton(p.id))")||!html.includes("group.append(addButton);\n   for(const goal of painLinkTargets(cloudSnapshot))"))throw Error('关联新增按钮位置错误');
if(!html.includes("id=\"mapped-goal-add\"")||!html.includes('不能直接对应的痛点，先保留“待登记目标”；新增目标后再关联。关联不等于已经解决。'))throw Error('痛点详情布局缺失');
const orbitSource=html.slice(html.indexOf('const motionPreference=matchMedia'),html.indexOf('</script>',html.indexOf('const motionPreference=matchMedia')));
const orbitTest=vm.runInNewContext(`
 let yaw=0,draws=0,drag=null,visible=true,modal=false,next=0;
 const queue=new Map(),listeners={},button={};
 const el=()=>button,ui=x=>x,matchMedia=()=>({matches:false,addEventListener(){}});
 const window={innerWidth:1000,innerHeight:800,addEventListener(){}};
 const document={hidden:false,querySelector:()=>modal?{}:null,addEventListener:(key,fn)=>listeners[key]=fn};
 const canvas={getBoundingClientRect:()=>({width:500,height:400,top:visible?10:1000,bottom:visible?410:1400,left:10,right:510})};
 const refresh=()=>{},draw=()=>draws++,releaseAtlasDrag=()=>{drag=null};
 const requestAnimationFrame=fn=>{queue.set(++next,fn);return next},cancelAnimationFrame=id=>queue.delete(id);
 `+orbitSource+`
 function tick(t){const items=[...queue.values()];queue.clear();for(const fn of items)fn(t)}
 tick(0);tick(40);const initial=draws;
 visible=false;tick(80);tick(120);const offscreen=draws;
 visible=true;tick(160);tick(200);const resumed=draws;
 modal=true;tick(240);tick(280);const dialogPaused=draws;
 modal=false;tick(320);tick(360);const dialogResumed=draws;
 button.onclick();const stopped=queue.size;
 button.onclick();tick(400);tick(440);const restarted=draws;
 document.hidden=true;listeners.visibilitychange();const hiddenStopped=queue.size;
 document.hidden=false;listeners.visibilitychange();tick(480);tick(520);
 ({initial,offscreen,resumed,dialogPaused,dialogResumed,stopped,restarted,hiddenStopped,final:draws,yaw});
 `);
if(orbitTest.initial!==1||orbitTest.offscreen!==1||orbitTest.resumed!==2||orbitTest.dialogPaused!==2||orbitTest.dialogResumed!==3||orbitTest.stopped!==0||orbitTest.restarted!==4||orbitTest.hiddenStopped!==0||orbitTest.final!==5||orbitTest.yaw<=0)throw Error('星图自动旋转恢复测试失败: '+JSON.stringify(orbitTest));
const startupScripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
if(!startupScripts[0].includes('var cloudSnapshot=null;')||startupScripts.slice(1).some(s=>s.includes('var cloudSnapshot=null;')))throw Error('共享快照必须在所有登记簿渲染前初始化');
const initialRender=startupScripts.find(s=>s.includes('function markRegisterCard('));
if(!initialRender||initialRender.indexOf('scheduleOrbit();\n// Start the animation')<0||initialRender.indexOf('scheduleOrbit();\n// Start the animation')>initialRender.lastIndexOf('refresh();'))throw Error('星图动画必须在首次登记簿渲染前启动');
const startupCards=initialRender.slice(initialRender.indexOf('function markRegisterCard('),initialRender.indexOf('function register(){'));
const earlyState=startupScripts[0].match(/var cloudSnapshot=null;/)[0];
const initialCardTest=vm.runInNewContext(earlyState+`
 const readOnlyView=false,ui=x=>x;
 const element=()=>({dataset:{},classList:{contains:()=>false},children:[],append(x){this.children.push(x)},setAttribute(){},addEventListener(){}});
 const document={createElement:element};
 `+startupCards+`
 const card=markRegisterCard(element(),'test'),list=element();
 appendRegisterAddCard(list,'goal');
 ({grip:card.children.length===1,disabled:list.children[0].disabled});
 `);
if(!initialCardTest.grip||!initialCardTest.disabled)throw Error('未加载 Notion 时初始卡片渲染失败');
for(const token of ['id="appearance-theme"','id="appearance-layout"','wx-life-theme-v1','wx-life-layout-v1','data-wx-theme="celadon"','data-wx-theme="sand"','data-wx-theme="glacier"','data-wx-layout="atlas"','data-wx-layout="reading"'])if(!html.includes(token))throw Error('外观切换缺失: '+token);
if(html.includes('WX THEME: STITCH'))throw Error('旧试用主题不应保留');
if(html.includes('id="category-order"'))throw Error('分类编辑器不应继续提供手工排序字段');
if(/(?:ntn_|secret_)[a-zA-Z0-9]{20,}/.test(html+worker))throw Error('疑似将 Notion 密钥写入了 GitHub 源码');
for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new vm.Script(match[1]);
execFileSync(process.execPath,['--check',path.join(site,'_worker.js')]);
const routes=JSON.parse(fs.readFileSync(path.join(site,'_routes.json'),'utf8'));
if(!routes.include?.includes('/*'))throw Error('Pages Worker 访问保护路由不完整');
console.log('OK: V2.0.3 基于 V2.0.2 的 HTML、API、保护机制与全部静态资源校验通过');
