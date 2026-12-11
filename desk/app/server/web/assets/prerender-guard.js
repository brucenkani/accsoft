/* The home page ships with a ready-made copy of the sign-in-free landing page (#pre) so search engines and slow connections see
   real content at once. The app replaces it as soon as it starts. This tiny script hides that copy where it would be wrong:
   for people who are signed in or on any other page. */
(function(){try{
  var h=location.hash,r=document.documentElement,hide=false;
  if(window.desktop||(h&&h!=='#landing'&&h!=='#'))hide=true;
  if(localStorage.getItem('afs-in')==='1')hide=true;
  if(hide)r.className+=' np';
}catch(e){}})();
