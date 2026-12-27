(function(){'use strict';
var sources=['website','youtube','instagram','tiktok','app_store','play_store','table_invite','share_card','venue','club','press','five_link','friend_ask'];
var query=new URLSearchParams(location.search),tag=query.get('source')||query.get('utm_source'),source=sources.indexOf(tag)>=0?tag:(query.get('c')&&location.pathname.indexOf('/penble/five/')===0?'five_link':query.get('c')&&location.pathname.indexOf('/penble/ask/')===0?'friend_ask':'website');
var invite=query.get('invite');if(!/^[A-Za-z0-9_-]{24,64}$/.test(invite||''))invite=null;
function count(event){fetch('https://penble-api.duckdns.org/api/growth/events',{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({source:source,event:event})}).catch(function(){})}
count('visit');
document.querySelectorAll('a[href]').forEach(function(a){
 var url;try{url=new URL(a.href,location.href)}catch(e){return}
 var store=url.hostname==='apps.apple.com'||url.hostname==='play.google.com';
 if(url.hostname==='play.google.com'){
  var params=new URLSearchParams({utm_source:source});if(invite)params.set('invite',invite);
  url.searchParams.set('referrer',params.toString());a.href=url.href;
 }
 if(url.origin===location.origin&&url.pathname.indexOf('/penble/')===0){url.searchParams.set('source',source);if(invite)url.searchParams.set('invite',invite);a.href=url.href}
 if(store)a.addEventListener('click',function(){count('store_click')});
});
})();
