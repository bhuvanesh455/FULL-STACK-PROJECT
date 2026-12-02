import React, { useState, useEffect } from "react";

const Props = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("https://jsonplaceholder.typicode.com/users")
      .then((response) => response.json())
      .then((data) => {
        setUsers(data);
        setLoading(false);
      })
      .catch((error) => {
        console.log("Error:", error);
        setLoading(false);
      });
  }, []);

  return (
    <div>
      <h2>User Details</h2>

      {loading ? (
        <h3>Loading...</h3>
      ) : (
        users.map((user) => (
          <div key={user.id}>
            <h3>NAME: {user.name}</h3>
            <h3>EMAIL: {user.email}</h3>
            <hr />
          </div>
        ))
      )}
    </div>
  );
};

export default Props;


