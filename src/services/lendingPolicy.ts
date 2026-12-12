import {Expense,Member,Room} from '../types';
/** A cash loan creates responsibility, not consumption. The authenticated actor is always the lender. */
export function loanExpense(room:Room,lender:Member,borrower:Member|undefined,amount:number,note:unknown,now:number):Expense {
 if(!lender.isActive||!borrower?.isActive||borrower.id===lender.id)throw new Error('Choose another active roommate.');
 if(typeof amount!=='number'||!Number.isFinite(amount)||amount<=0||amount>10000000||Math.abs(amount*100-Math.round(amount*100))>0.000001)throw new Error('Enter a positive amount with at most two decimal places.');
 if(note!==undefined&&(typeof note!=='string'||note.length>500))throw new Error('Keep the note within 500 characters.');
 return {id:'',roomId:room.id,seasonId:room.activeSeasonId,kind:'loan',title:`Loan to ${borrower.displayName||'roommate'}`,note:typeof note==='string'?note.trim():'',date:now,createdAt:now,createdBy:lender.userId,splitMethod:'manual',total:amount,isUtility:false,payerIds:[lender.id],payerAllocations:[{memberId:lender.id,amount}],items:[{foodId:null,name:'Money lent · no interest',basePrice:amount,amountMode:'split-total',consumers:[{memberId:borrower.id,extraAmount:0}]}],involvedMemberIds:[lender.id,borrower.id]};
}
