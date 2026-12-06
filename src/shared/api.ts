export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  status: 'ready';
};

export type ApiErrorResponse = {
  status: 'error';
  message: string;
};
