import type { MatchView } from '../src/lib/beatfirst-duels'

// A change in the other player's readiness matters even before either score
// can be revealed. No names, round tokens, scores or email go into receipts.
export function eventKey(m:MatchView) {
  return [m.id,m.status,m.round,Number(m.submitted),Number(m.friendReady)].join('/')
}

export function notification(m:MatchView) {
  const friend=m.friend
  if(m.status==='invited')return m.host
    ? {title:'Challenge sent', detail:'Waiting for your friend to accept.', icon:'send'}
    : {title:friend+' challenged you', detail:m.format===1?'Play one round each. The higher score wins.':
      'First to '+Math.ceil(m.format/2)+' wins takes the match. Tied rounds are replayed.', icon:'rhythm'}
  if(m.status==='cancelled')return {title:'Challenge canceled', detail:m.host?'You canceled this invitation.':friend+' canceled this invitation.',icon:'send'}
  if(m.status==='declined')return {title:m.host?'Challenge declined':'You declined', detail:'This invitation is closed.',icon:'send'}
  if(m.status==='finished')return {title:m.wins>m.losses?'You won!':friend+' won',icon:'trophy',
    detail:m.format===1?'':('Final round · You '+m.last?.[0]+' · '+friend+' '+m.last?.[1])}
  if(m.submitted)return {title:'Round complete',detail:'Waiting for '+friend+'. You’ll see both scores when they finish.',icon:'clock'}
  if(m.friendReady)return {title:'Your turn to play',detail:friend+' finished. Play to reveal both scores.',icon:'play'}
  if(m.last)return {title:m.last[0]===m.last[1]?'Tie! Play again':m.last[0]>m.last[1]?'You won the round!':friend+' won the round',
    detail:'You '+m.last[0]+' · '+friend+' '+m.last[1]+'. Round '+m.round+' is ready.',icon:'rhythm'}
  return {title:m.host?friend+' accepted':'You’re in!',detail:'Play when you’re ready. Scores stay hidden until both of you finish.',icon:'rhythm'}
}
