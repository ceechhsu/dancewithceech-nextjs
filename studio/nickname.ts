// A separate BeatFirst identity. No profile, email or account information is used.
const starts = ['Neon','Disco','Soul','Groove','Funk','Bop','Beat','Echo','Pop','Jazz','Turbo','Bass','Loop','Tempo','Vinyl','Sonic']
const ends = ['Panda','Star','Owl','Wave','Lynx','Pop','Fox','Dino','Cat','Pilot','Kid','Rocket','Jam','Tiger','Kick','Shuffle']
export function randomNickname() {
  const [a,b,c] = crypto.getRandomValues(new Uint16Array(3))
  return starts[a % starts.length] + ends[b % ends.length] + (10 + c % 90)
}
