export type Question={
  text:string
  choices:[string,string,string]
  correct:0|1|2
  why:string
}
export type QuizBank<Topic extends string=string>=Record<Topic,Question[]> & {test:(Question&{topic:Topic})[]}
export type Attempt={answers:number[],index:number}
type Attempts=Partial<Record<string,Attempt>>

export function parseAttempts(raw:string|null,quizzes:QuizBank):Attempts{
  if(!raw)return {}
  const result:Attempts={}
  try{
    const stored=JSON.parse(raw)
    for(const id of Object.keys(quizzes)){
      const {answers,index}=stored?.[id]??{}
      if(Array.isArray(answers)&&answers.length<=quizzes[id].length&&
        answers.every(value=>[0,1,2].includes(value))&&Number.isInteger(index)&&
        index>=0&&(index===answers.length||index===answers.length-1))result[id]={answers,index}
    }
  }catch{return {}}
  return result
}
