// Only this separate page can open the shareable practice diary.
export const tour=typeof location!=='undefined'&&location.origin==='https://app.groomersdogparlour.co.za'&&/^\/practice\/?$/.test(location.pathname)
