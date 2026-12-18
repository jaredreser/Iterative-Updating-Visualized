// Five More Minutes. The first four thoughts share a single memory state.
export const story=[
  ['Alarm','There’s my alarm.'],
  ['Bed','I don’t want to get out of bed.'],
  ['Chair','My clothes are on the chair.'],
  ['Door','Right there by the door.'],
  ['Early','It’s still so dark outside. Why did I set my alarm so early?'],
  ['Five minutes','I could probably sleep another five minutes.'],
  ['Getting ready','How long is it going to take me to get ready?'],
  ['Hair','I washed my hair last night. That’ll save some time.'],
  ['Iron','Do I need to iron that shirt?'],
  ['Jacket','I could just wear my jacket over it.'],
  ['Keys','Are my keys still in my jacket pocket?'],
  ['Leave','What time do I need to leave the house?'],
  ['Meeting','I’ve got that meeting this morning.'],
  ['Nine','Was it at nine? Yeah, nine.'],
  ['Office','I should probably get to the office a little early.'],
  ['Parking','Especially if I have trouble finding parking again.'],
  ['Quarter to nine','I should be there by a quarter to nine.'],
  ['Rush hour','It’s going to be right in the middle of rush hour.'],
  ['Shortcut','Maybe I’ll take that shortcut past the elementary school.'],
  ['Traffic','Actually, the traffic is even worse when everyone’s dropping off their kids.'],
  ['Usual route','I’ll just go the usual way.'],
  ['Vibration','There goes my phone vibrating again.'],
  ['Wake up','Has it already been five minutes? I really need to wake up.'],
  ['X button','I could just hit the little X and turn the alarm off.'],
  ['Yesterday','That’s what I did yesterday, and I fell back asleep for twenty minutes.'],
  ['Zzz · Snooze','Better hit snooze again. Just in case.']
].map(([word,thought],i)=>({letter:String.fromCharCode(65+i),word,thought}));

export const ending='I’ll get up before it goes off.';
export const states=[
  'ABCD','ABDE','ABEF','BEFG','BFGH','FGHI','FGIJ','FGJK',
  'GJKL','GKLM','GLMN','LMNO','LMOP','LMPQ','LPQR','LQRS',
  'QRST','QSTU','QTUV','QUVW','QVWX','VWXY','WXYZ'
];
export const itemFor=letter=>story[letter.charCodeAt(0)-65];
export const stateFor=cue=>Math.max(0,cue-3);
export const lineFor=cue=>story[cue].thought+(cue===story.length-1?' '+ending:'');

// Give the longer sentences time to be read. A replay starts a fresh
// episode after the closing line, without inventing intermediate states.
let end=0;
export const cues=story.map((_,i)=>{
  const start=end;
  const words=lineFor(i).split(' ').length;
  end+=Math.max(3000,1350+words*295)+(i===story.length-1?2200:0);
  return {start,end,step:stateFor(i),cue:i};
});
export const duration=end;
