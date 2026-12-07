const key='koktau-guest-name';
const root=document.getElementById('root');
function signIn(){
  root.innerHTML='<main class="guest-page"><section class="guest-card"><img src="./mark.svg" width="44" height="44" alt=""><p class="guest-product">Коктау · CRM торгового центра</p><h1>Вход в CRM</h1><p>Введите любое имя для входа. Пароль не нужен.</p><form><label for="guest-name">Ваше имя или логин</label><input id="guest-name" name="name" autocomplete="username" maxlength="80" required autofocus><button class="btn primary" type="submit">Войти</button></form></section></main>';
  const input=root.querySelector('input');
  input.focus();
  root.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();
    const name=input.value.trim();
    if(!name){input.setCustomValidity('Введите имя или логин.');input.reportValidity();return;}
    localStorage.setItem(key,name);location.reload();
  });
  input.addEventListener('input',()=>input.setCustomValidity(''));
}
if(!localStorage.getItem(key)?.trim())signIn();
else {
  await import('./app.js');
  const account=document.createElement('button');
  account.type='button';account.className='guest-account';account.textContent=localStorage.getItem(key);
  account.title='Сменить имя';account.setAttribute('aria-label','Сменить имя · '+account.textContent);
  account.addEventListener('click',()=>{localStorage.removeItem(key);location.reload();});
  const place=()=>{const header=root.querySelector('header.top');if(header && account.parentNode!==header)header.append(account);};
  place();
  new MutationObserver(place).observe(root,{childList:true,subtree:true});
}
