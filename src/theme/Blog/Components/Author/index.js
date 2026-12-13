import React from 'react';
import BlogAuthor from '@theme-original/Blog/Components/Author';
import avatar from '@site/src/components/Home/avatar.webp';

export default function Author({author, ...props}) {
  const profile = author.key === 'jiguanchen' ? {...author, imageURL: avatar} : author;
  return <BlogAuthor {...props} author={profile} />;
}
