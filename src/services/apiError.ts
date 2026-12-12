/** Only explicitly classified domain failures may cross the API boundary. */
export class ApiError extends Error {
 constructor(public code:string,message:string,public status=400){super(message);}
}
