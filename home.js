// Demo data: replace with backend API data when available.
(() => {
const photos = {
 pizza:'photo-1574071318508-1cdbab80d002', pasta:'photo-1551183053-bf91a1d81141',
 burger:'photo-1568901346375-23c9450c58cd', fries:'photo-1573080496219-bb080dd4f877',
 chicken:'photo-1562967914-608f82629710', sushi:'photo-1579871494447-9811cf80d66c',
 ramen:'photo-1569718212165-3a8278d5f624', dessert:'photo-1563805042-7684c019e1cb',
 drink:'photo-1544145945-f90425340c7e'
};
const restaurants = [
 {id:'italy', name:'Bella Italia', country:'🇮🇹 Italian', description:'Wood-fired pizza, comforting pasta and classic Italian desserts.', rating:'4.8', eta:'20–30 min', photo:'pizza', emoji:'🍕', meals:[
  ['margherita','Margherita Pizza','Tomato sauce, mozzarella and fresh basil.',240,780,'Pizza','pizza','🍕'],
  ['alfredo','Chicken Alfredo','Fettuccine with creamy parmesan sauce and grilled chicken.',260,920,'Pasta','pasta','🍝'],
  ['arrabbiata','Penne Arrabbiata','Penne with spicy tomato sauce and garlic.',210,610,'Pasta','pasta','🍝'],
  ['gelato','Vanilla Gelato','Creamy Italian-style vanilla ice cream.',110,230,'Desserts','dessert','🍨']]},
 {id:'america', name:'The American Grill', country:'🇺🇸 American', description:'Juicy burgers, crispy chicken and classic comfort food.', rating:'4.9', eta:'15–25 min', photo:'burger', emoji:'🍔', meals:[
  ['smash','Double Smash Burger','Two beef patties, cheddar, pickles and signature sauce.',280,850,'Burgers','burger','🍔'],
  ['chicken','Crispy Chicken','Golden breaded chicken with a house dipping sauce.',220,640,'Chicken','chicken','🍗'],
  ['fries','Loaded Fries','Crispy fries topped with cheddar and house sauce.',140,480,'Sides','fries','🍟'],
  ['lemonade','Fresh Lemonade','Chilled lemon drink with ice.',65,120,'Drinks','drink','🍋']]},
 {id:'japan', name:'Tokyo Kitchen', country:'🇯🇵 Japanese', description:'Fresh sushi, comforting ramen and Japanese favourites.', rating:'4.7', eta:'25–35 min', photo:'sushi', emoji:'🍣', meals:[
  ['salmon','Salmon Sushi Roll','Eight pieces with salmon, cucumber and rice.',290,390,'Sushi','sushi','🍣'],
  ['ramen','Chicken Ramen','Noodles in chicken broth with egg and vegetables.',270,690,'Ramen','ramen','🍜'],
  ['veggie','Vegetable Sushi Roll','Eight pieces with avocado, cucumber and carrot.',210,310,'Sushi','sushi','🍣'],
  ['matcha','Matcha Ice Cream','Japanese-style green tea ice cream.',120,240,'Desserts','dessert','🍨']]}
];
const meals = restaurants.flatMap(r => r.meals.map(([id,name,description,price,calories,category,photo,emoji]) => ({id,name,description,price,calories,category,photo,emoji,restaurant:r})));
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',maximumFractionDigits:0}).format(n);
function picture(photo,emoji,name){return `<div class="food-photo"><span aria-hidden="true">${emoji}</span><img src="https://images.unsplash.com/${photos[photo]}?auto=format&fit=crop&w=850&q=80" alt="${name}" loading="lazy"></div>`;}
function restaurantCard(r){return `<article class="catalog-card">${picture(r.photo,r.emoji,r.name)}<div class="catalog-info"><span class="hero-label">${r.country} cuisine</span><h3>${r.name}</h3><p>${r.description}</p><div class="food-meta"><span>★ ${r.rating}</span><span>◷ ${r.eta}</span><span>${r.meals.length} dishes</span></div><a class="catalog-button" href="#restaurant/${r.id}">Explore menu →</a></div></article>`;}
function mealCard(m){return `<article class="catalog-card">${picture(m.photo,m.emoji,m.name)}<div class="catalog-info"><a class="catalog-muted" href="#restaurant/${m.restaurant.id}">${m.restaurant.name}</a><h3>${m.name}</h3><p>${m.description}</p><div class="food-meta"><span>🔥 ${m.calories} kcal</span><span>◷ ${m.restaurant.eta}</span></div><div class="price-row"><strong>${money(m.price)}</strong><button class="catalog-button" type="button" data-add="${m.id}">+ Add</button></div></div></article>`;}
// If an external demo photograph fails to load, keep the emoji placeholder.
document.addEventListener('error',e=>{if(e.target.matches?.('.food-photo img')) e.target.remove();},true);
$('restaurant-grid').innerHTML = restaurants.map(restaurantCard).join('');
let category='All', query='', filtered=false;
function showRecommendations(){
 const q=query.toLowerCase();
 const matches=meals.filter(m=>(category==='All'||m.category===category)&&(m.name+' '+m.description+' '+m.restaurant.name+' '+m.restaurant.country+' '+m.category).toLowerCase().includes(q));
 const shown=filtered?matches:['margherita','smash','salmon'].map(id=>meals.find(m=>m.id===id));
 $('recommendation-title').textContent=filtered?'Matching meals':'Recommended for you';
 $('recommendation-grid').innerHTML=shown.length?shown.map(mealCard).join(''):'<p class="catalog-muted">No matching meals. Try another search or category.</p>';
}
const categories=[...document.querySelectorAll('.category-card')];
function selectCategory(card){categories.forEach(c=>{c.classList.toggle('selected',c===card);c.setAttribute('aria-pressed',String(c===card));});}
categories.forEach(card=>card.addEventListener('click',()=>{selectCategory(card);category=card.dataset.category||card.textContent.replace(card.querySelector('span').textContent,'').trim();query='';$('search-input').value='';filtered=category!=='All';showRecommendations();$('recommendations').scrollIntoView({block:'start',behavior:'smooth'});}));
$('food-search').addEventListener('submit',e=>{e.preventDefault();query=$('search-input').value.trim();category='All';selectCategory(categories[0]);filtered=!!query;showRecommendations();$('recommendations').scrollIntoView({behavior:'smooth'});});
$('reset-filter').addEventListener('click',()=>{category='All';query='';filtered=true;$('search-input').value='';selectCategory(categories[0]);showRecommendations();});
function route(){const id=location.hash.startsWith('#restaurant/')?location.hash.slice(12):'';const r=restaurants.find(r=>r.id===id);$('home-view').hidden=!!r;$('restaurant-view').hidden=!r;if(r){$('restaurant-view').innerHTML=`<a class="outline-action" href="#home">← Back to restaurants</a><div class="menu-banner"><div class="catalog-info"><span class="hero-label">${r.country} cuisine</span><h1>${r.name}</h1><p>${r.description}</p><div class="food-meta"><span>★ ${r.rating}</span><span>◷ ${r.eta} estimated</span></div></div>${picture(r.photo,r.emoji,r.name)}</div><div class="section-heading"><h2>Explore our menu</h2><span class="catalog-muted">${r.meals.length} dishes · estimated calories per serving</span></div><div class="meal-grid">${meals.filter(m=>m.restaurant===r).map(mealCard).join('')}</div>`;}window.scrollTo(0,0);}
window.addEventListener('hashchange',route);
let cart={};try{const saved=JSON.parse(localStorage.getItem('campusbites-demo-cart')||'{}');for(const m of meals){if(Number.isInteger(saved?.[m.id])&&saved[m.id]>0)cart[m.id]=Math.min(saved[m.id],99);}}catch{}
let noticeTimer;
function updateCart(){let total=0,count=0;const rows=[];for(const m of meals){const n=cart[m.id]||0;if(!n)continue;total+=n*m.price;count+=n;rows.push(`<div class="cart-row"><div><strong>${m.name}</strong><br><span class="catalog-muted">${money(m.price*n)}</span></div><div class="cart-controls"><button data-minus="${m.id}" aria-label="Remove one ${m.name}">−</button><span>${n}</span><button data-add="${m.id}" aria-label="Add one ${m.name}">+</button></div></div>`);}$('cart-count').textContent=count;$('cart-total').textContent=money(total);$('cart-items').innerHTML=rows.join('')||'<p class="catalog-muted">Your cart is empty.</p>';try{localStorage.setItem('campusbites-demo-cart',JSON.stringify(cart));}catch{}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-add],[data-minus]');if(!b)return;const id=b.dataset.add||b.dataset.minus;if(!meals.some(m=>m.id===id))return;cart[id]=Math.min(99,Math.max(0,(cart[id]||0)+(b.dataset.add?1:-1)));updateCart();if(b.dataset.add&&!$('cart-dialog').open){$('cart-notice').textContent='Added to your cart';$('cart-notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('cart-notice').hidden=true,1800);}});
$('open-cart').addEventListener('click',()=>$('cart-dialog').showModal());$('close-cart').addEventListener('click',()=>$('cart-dialog').close());
selectCategory(categories[0]);showRecommendations();updateCart();route();
})();
