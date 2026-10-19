import {getStore} from '@netlify/blobs';
import {createVisitorHandler} from '../lib/visitor-handler.mjs';
export default createVisitorHandler({
  getStore: () => getStore({name:'nest-in-pg-visitors-v1',consistency:'strong'}),
});
export const config={path:'/api/visitors'};
